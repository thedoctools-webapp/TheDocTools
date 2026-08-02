// Phase 8 | Paddle adapter (Paddle Billing API v1).
//
// Paddle is a merchant of record: it owns tax calculation, collection and
// remittance, and it does not expose an authorize/capture split. Those facts
// are confined to this file. The billing domain only ever sees the canonical
// payment states, and `capabilities.merchantOfRecord` is how callers learn
// that tax is handled provider-side rather than by branching on "paddle".

import {
  type CanonicalCustomer, type CanonicalInvoice, type CanonicalPayment, type CanonicalRefund,
  type CanonicalSettlement, type CanonicalSubscription, type CanonicalTransaction,
  type CreatePaymentInput, type CreateSubscriptionInput, type CustomerInput, type MoneyInput,
  type NormalizedEvent, type OperationContext, type PaymentEnvironment, type PaymentProviderAdapter,
  type PaymentStatus, type ProviderHealth, type RefundPaymentInput, type UpdateSubscriptionInput,
  type VerifiedWebhook,
  PaymentError, notConfigured, unsupported,
} from "../types.ts";
import { hmacSha256Hex, providerCall, timingSafeEqual, withinReplayWindow } from "../http.ts";

/** Paddle transaction status -> canonical status. */
const TXN_STATUS: Record<string, PaymentStatus> = {
  draft: "created",
  ready: "pending",
  billed: "pending",
  paid: "captured",
  completed: "captured",
  past_due: "failed",
  canceled: "cancelled",
};

export class PaddleAdapter implements PaymentProviderAdapter {
  readonly kind = "paddle" as const;
  readonly environment: PaymentEnvironment;
  readonly capabilities = {
    authorizeCapture: false, // Paddle has no separate authorization hold.
    partialRefund: true,
    subscriptions: true,
    hostedCheckout: true,
    customerPortal: true,
    usageBilling: false,
    providerManagedTax: true,
    merchantOfRecord: true,
    threeDs: true,
  };

  private readonly key: string;
  private readonly base: string;

  constructor(opts: { apiKey?: string | null; environment?: PaymentEnvironment } = {}) {
    const key = opts.apiKey ?? Deno.env.get("PADDLE_API_KEY") ?? "";
    if (!key) throw notConfigured("paddle", "PADDLE_API_KEY");
    this.key = key;
    this.environment = opts.environment ?? (key.includes("sdbx") || key.startsWith("pdl_sdbx") ? "sandbox" : "live");
    this.base = this.environment === "live" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
  }

  private call<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown, ctx?: OperationContext) {
    return providerCall<T>({
      providerKind: "paddle",
      method,
      url: `${this.base}${path}`,
      headers: {
        authorization: `Bearer ${this.key}`,
        "paddle-version": "1",
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      // Paddle does not accept an idempotency header; we rely on our own
      // pay_operations claim plus the transaction fingerprint instead.
      idempotencyHeader: undefined,
      timeoutMs: 20_000,
    });
  }

  // ---------------- customers ----------------
  async createCustomer(input: CustomerInput, _ctx: OperationContext): Promise<CanonicalCustomer> {
    if (!input.email) {
      throw new PaymentError({ code: "invalid_request", message: "Paddle requires an email to create a customer" });
    }
    const res = await this.call<any>("POST", "/customers", {
      email: input.email,
      name: input.name,
      custom_data: input.metadata ?? undefined,
    });
    return this.toCustomer(res.body?.data);
  }

  async updateCustomer(id: string, input: CustomerInput, _ctx: OperationContext): Promise<CanonicalCustomer> {
    const res = await this.call<any>("PATCH", `/customers/${encodeURIComponent(id)}`, {
      email: input.email, name: input.name, custom_data: input.metadata ?? undefined,
    });
    return this.toCustomer(res.body?.data);
  }

  private toCustomer(c: any): CanonicalCustomer {
    return { externalCustomerId: c?.id, email: c?.email ?? null, name: c?.name ?? null, country: null, raw: c };
  }

  // ---------------- payments ----------------
  async createPayment(input: CreatePaymentInput, ctx: OperationContext): Promise<CanonicalPayment> {
    if (!input.priceRefs?.length) {
      throw new PaymentError({
        code: "invalid_request",
        message: "Paddle transactions require catalogue price references (priceRefs).",
      });
    }
    const res = await this.call<any>("POST", "/transactions", {
      items: input.priceRefs.map((p) => ({ price_id: p.priceRef, quantity: p.quantity })),
      customer_id: input.customerRef ?? undefined,
      currency_code: input.amount.currency,
      collection_mode: "automatic",
      custom_data: { ...(input.metadata ?? {}), operation_id: ctx.operationId ?? null },
    }, ctx);
    return this.toPayment(res.body?.data);
  }

  authorizePayment(_input: CreatePaymentInput, _ctx: OperationContext): Promise<CanonicalPayment> {
    // Merchant-of-record model: no authorization hold exists to place.
    throw unsupported("paddle", "authorizePayment");
  }

  capturePayment(_id: string, _amount: MoneyInput | undefined, _ctx: OperationContext): Promise<CanonicalPayment> {
    throw unsupported("paddle", "capturePayment");
  }

  async cancelPayment(id: string, _reason: string | undefined, _ctx: OperationContext): Promise<CanonicalPayment> {
    const res = await this.call<any>("PATCH", `/transactions/${encodeURIComponent(id)}`, { status: "canceled" });
    return this.toPayment(res.body?.data);
  }

  async refundPayment(input: RefundPaymentInput, ctx: OperationContext): Promise<CanonicalRefund> {
    const txn = await this.call<any>("GET", `/transactions/${encodeURIComponent(input.externalPaymentId)}`);
    const items: any[] = txn.body?.data?.details?.line_items ?? txn.body?.data?.items ?? [];
    const full = !input.amount;
    const res = await this.call<any>("POST", "/adjustments", {
      action: "refund",
      transaction_id: input.externalPaymentId,
      reason: input.reason ?? "requested_by_customer",
      items: items.map((li: any) => ({
        item_id: li.id,
        type: full ? "full" : "partial",
        ...(full ? {} : { amount: input.amount!.amountMinor }),
      })),
    }, ctx);
    const a = res.body?.data;
    return {
      externalRefundId: a?.id,
      status: a?.status === "approved" ? "succeeded" : a?.status === "rejected" ? "failed" : "pending",
      amountMinor: String(a?.totals?.total ?? input.amount?.amountMinor ?? "0"),
      currency: String(a?.currency_code ?? input.amount?.currency ?? "USD").toUpperCase(),
      reason: input.reason ?? null,
      raw: a,
    };
  }

  async retrievePayment(id: string): Promise<CanonicalPayment> {
    const res = await this.call<any>("GET", `/transactions/${encodeURIComponent(id)}?include=payments`);
    return this.toPayment(res.body?.data);
  }

  private toPayment(t: any): CanonicalPayment {
    const totals = t?.details?.totals ?? t?.totals ?? {};
    const payout = t?.details?.payout_totals ?? null;
    const status: PaymentStatus = TXN_STATUS[String(t?.status)] ?? "pending";
    const attempt = (t?.payments ?? [])[0] ?? null;
    return {
      externalPaymentId: t?.id,
      status,
      externalStatus: String(t?.status ?? "unknown"),
      amountMinor: String(totals.total ?? "0"),
      currency: String(t?.currency_code ?? "USD").toUpperCase(),
      amountCapturedMinor: status === "captured" ? String(totals.total ?? "0") : "0",
      amountRefundedMinor: String(totals.credit ?? "0"),
      feeMinor: String(totals.fee ?? "0"),
      taxMinor: String(totals.tax ?? "0"),
      settlementCurrency: payout?.currency_code ? String(payout.currency_code).toUpperCase() : null,
      settlementAmountMinor: payout?.earnings ? String(payout.earnings) : null,
      exchangeRate: null,
      requiresAction: status === "pending" && !!t?.checkout?.url,
      nextAction: t?.checkout?.url ? { kind: "hosted_checkout", url: t.checkout.url } : null,
      threeDsStatus: null,
      paymentMethod: attempt?.method_details
        ? {
            externalPaymentMethodId: String(attempt.payment_method_id ?? ""),
            type: String(attempt.method_details.type ?? "card"),
            brand: attempt.method_details.card?.type ?? null,
            lastFour: attempt.method_details.card?.last4 ?? null,
            expMonth: attempt.method_details.card?.expiry_month ?? null,
            expYear: attempt.method_details.card?.expiry_year ?? null,
            raw: attempt.method_details,
          }
        : null,
      providerRisk: null,
      failureCode: attempt?.error_code ?? null,
      failureMessage: attempt?.error_code ?? null,
      createdAt: t?.created_at ?? null,
      raw: t,
    };
  }

  // ---------------- subscriptions ----------------
  async createSubscription(input: CreateSubscriptionInput, ctx: OperationContext): Promise<CanonicalSubscription> {
    // Paddle creates subscriptions from a completed checkout transaction, so a
    // transaction is opened here and the subscription arrives via webhook.
    const res = await this.call<any>("POST", "/transactions", {
      items: input.items.map((i) => ({ price_id: i.priceRef, quantity: i.quantity })),
      customer_id: input.customerRef,
      currency_code: input.currency,
      collection_mode: "automatic",
      custom_data: { ...(input.metadata ?? {}), operation_id: ctx.operationId ?? null, intent: "subscription" },
    }, ctx);
    const t = res.body?.data;
    return {
      externalSubscriptionId: t?.subscription_id ?? t?.id,
      status: String(t?.status ?? "pending"),
      currency: String(t?.currency_code ?? input.currency).toUpperCase(),
      currentPeriodStart: t?.billing_period?.starts_at ?? null,
      currentPeriodEnd: t?.billing_period?.ends_at ?? null,
      cancelAtPeriodEnd: false,
      items: input.items,
      raw: t,
    };
  }

  async updateSubscription(input: UpdateSubscriptionInput, _ctx: OperationContext): Promise<CanonicalSubscription> {
    const res = await this.call<any>("PATCH", `/subscriptions/${encodeURIComponent(input.externalSubscriptionId)}`, {
      ...(input.items ? { items: input.items.map((i) => ({ price_id: i.priceRef, quantity: i.quantity })) } : {}),
      proration_billing_mode: input.prorate === false ? "do_not_bill" : "prorated_immediately",
      ...(input.metadata ? { custom_data: input.metadata } : {}),
    });
    return this.toSubscription(res.body?.data);
  }

  async cancelSubscription(id: string, atPeriodEnd: boolean, _ctx: OperationContext): Promise<CanonicalSubscription> {
    const res = await this.call<any>("POST", `/subscriptions/${encodeURIComponent(id)}/cancel`, {
      effective_from: atPeriodEnd ? "next_billing_period" : "immediately",
    });
    return this.toSubscription(res.body?.data);
  }

  private toSubscription(s: any): CanonicalSubscription {
    return {
      externalSubscriptionId: s?.id,
      status: String(s?.status ?? "unknown"),
      currency: String(s?.currency_code ?? "USD").toUpperCase(),
      currentPeriodStart: s?.current_billing_period?.starts_at ?? null,
      currentPeriodEnd: s?.current_billing_period?.ends_at ?? null,
      cancelAtPeriodEnd: !!s?.scheduled_change && s.scheduled_change.action === "cancel",
      items: (s?.items ?? []).map((i: any) => ({ priceRef: i.price?.id, quantity: i.quantity ?? 1 })),
      raw: s,
    };
  }

  // ---------------- reads ----------------
  async retrieveInvoice(id: string): Promise<CanonicalInvoice> {
    // Paddle's invoice equivalent is the transaction document.
    const res = await this.call<any>("GET", `/transactions/${encodeURIComponent(id)}`);
    const t = res.body?.data;
    const totals = t?.details?.totals ?? {};
    return {
      externalInvoiceId: t?.invoice_id ?? t?.id,
      status: String(t?.status ?? "unknown"),
      amountDueMinor: String(totals.total ?? "0"),
      amountPaidMinor: String(totals.total ?? "0"),
      currency: String(t?.currency_code ?? "USD").toUpperCase(),
      taxMinor: String(totals.tax ?? "0"),
      hostedUrl: t?.checkout?.url ?? null,
      pdfUrl: null,
      periodStart: t?.billing_period?.starts_at ?? null,
      periodEnd: t?.billing_period?.ends_at ?? null,
      raw: t,
    };
  }

  async retrieveTransaction(id: string): Promise<CanonicalTransaction> {
    const res = await this.call<any>("GET", `/transactions/${encodeURIComponent(id)}`);
    return this.toTransaction(res.body?.data);
  }

  async listTransactions(range: { from: string; to: string; cursor?: string; limit?: number }) {
    const qs = new URLSearchParams({
      per_page: String(Math.min(range.limit ?? 100, 200)),
      "created_at[GTE]": new Date(range.from).toISOString(),
      "created_at[LTE]": new Date(range.to).toISOString(),
    });
    if (range.cursor) qs.set("after", range.cursor);
    const res = await this.call<any>("GET", `/transactions?${qs}`);
    const data: any[] = res.body?.data ?? [];
    return {
      transactions: data.map((t) => this.toTransaction(t)),
      nextCursor: res.body?.meta?.pagination?.has_more ? res.body?.meta?.pagination?.next ?? null : null,
    };
  }

  private toTransaction(t: any): CanonicalTransaction {
    const totals = t?.details?.totals ?? {};
    const payout = t?.details?.payout_totals ?? null;
    const credit = BigInt(totals.credit ?? 0);
    return {
      externalTransactionId: t?.id,
      kind: credit > 0n ? "refund" : "sale",
      amountMinor: String(totals.total ?? "0"),
      currency: String(t?.currency_code ?? "USD").toUpperCase(),
      feeMinor: String(totals.fee ?? "0"),
      taxMinor: String(totals.tax ?? "0"),
      netMinor: String(totals.earnings ?? "0"),
      settlementCurrency: payout?.currency_code ? String(payout.currency_code).toUpperCase() : null,
      settlementAmountMinor: payout?.earnings ? String(payout.earnings) : null,
      exchangeRate: null,
      occurredAt: t?.created_at ?? new Date().toISOString(),
      settledAt: t?.billed_at ?? null,
      raw: t,
    };
  }

  async listSettlements(range: { from: string; to: string }): Promise<CanonicalSettlement[]> {
    // Paddle exposes payouts through the reports API; unavailable payouts are
    // reported as an empty list rather than a fabricated settlement.
    try {
      const res = await this.call<any>("GET", `/payouts?per_page=100`);
      return (res.body?.data ?? []).map((p: any) => ({
        externalPayoutId: p.id,
        currency: String(p.currency_code ?? "USD").toUpperCase(),
        grossMinor: String(p.amount ?? "0"),
        feeMinor: "0",
        taxMinor: "0",
        refundMinor: "0",
        adjustmentMinor: "0",
        netMinor: String(p.amount ?? "0"),
        status: String(p.status ?? "unknown"),
        settlementDate: p.paid_at ? String(p.paid_at).slice(0, 10) : null,
        periodStart: range.from.slice(0, 10),
        periodEnd: range.to.slice(0, 10),
        transactionCount: 0,
        raw: p,
      }));
    } catch (err) {
      if (err instanceof PaymentError && err.status === 404) return [];
      throw err;
    }
  }

  async createCheckoutSession(input: CreatePaymentInput & { customerRef?: string | null }, ctx: OperationContext) {
    const payment = await this.createPayment(input, ctx);
    const url = (payment.raw as any)?.checkout?.url;
    if (!url) {
      throw new PaymentError({
        code: "provider_rejected",
        message: "Paddle did not return a checkout URL. Confirm a default payment link is configured for this Paddle account.",
        status: 502,
      });
    }
    return { url: String(url), externalSessionId: payment.externalPaymentId, raw: payment.raw };
  }

  // ---------------- webhooks ----------------
  async verifyWebhook(rawBody: string, headers: Headers, secrets: string[]): Promise<VerifiedWebhook> {
    const header = headers.get("paddle-signature") ?? "";
    const parts = header.split(";").map((p) => p.trim().split("="));
    const ts = parts.find((p) => p[0] === "ts")?.[1] ?? "";
    const h1 = parts.filter((p) => p[0] === "h1").map((p) => p[1]);
    const fail = (reason: string): VerifiedWebhook =>
      ({ valid: false, reason, externalEventId: null, eventType: null, eventTimestamp: null, payload: null });

    if (!ts || h1.length === 0) return fail("missing_signature_header");
    if (!withinReplayWindow(Number(ts))) return fail("timestamp_outside_tolerance");

    let matched = false;
    for (const secret of secrets.filter(Boolean)) {
      const expected = await hmacSha256Hex(secret, `${ts}:${rawBody}`);
      if (h1.some((s) => timingSafeEqual(s, expected))) { matched = true; break; }
    }
    if (!matched) return fail("signature_mismatch");

    let payload: any;
    try { payload = JSON.parse(rawBody); } catch { return fail("invalid_json"); }
    return {
      valid: true,
      externalEventId: payload?.event_id ?? payload?.notification_id ?? null,
      eventType: payload?.event_type ?? null,
      eventTimestamp: payload?.occurred_at ?? null,
      apiVersion: "1",
      payload,
    };
  }

  normalizeEvent(eventType: string, payload: any): NormalizedEvent {
    const d = payload?.data ?? {};
    const totals = d?.details?.totals ?? d?.totals ?? {};
    const base = {
      occurredAt: payload?.occurred_at ?? null,
      currency: d?.currency_code ? String(d.currency_code).toUpperCase() : null,
      data: { paddle_event: eventType, object_id: d?.id },
      taxMinor: totals.tax != null ? String(totals.tax) : null,
      feeMinor: totals.fee != null ? String(totals.fee) : null,
    };

    switch (eventType) {
      case "transaction.created":
        return { ...base, canonicalType: "PaymentCreated", externalPaymentId: d.id, status: "created", amountMinor: String(totals.total ?? "0") };
      case "transaction.ready":
      case "transaction.billed":
        return { ...base, canonicalType: "PaymentCreated", externalPaymentId: d.id, status: "pending", amountMinor: String(totals.total ?? "0") };
      case "transaction.paid":
      case "transaction.completed":
        return { ...base, canonicalType: "PaymentCaptured", externalPaymentId: d.id, status: "captured",
                 amountMinor: String(totals.total ?? "0"), capturedMinor: String(totals.total ?? "0") };
      case "transaction.payment_failed":
        return { ...base, canonicalType: "PaymentFailed", externalPaymentId: d.transaction_id ?? d.id, status: "failed",
                 amountMinor: String(totals.total ?? "0"),
                 failureCode: (d.payments ?? [])[0]?.error_code ?? null };
      case "transaction.canceled":
        return { ...base, canonicalType: "PaymentCancelled", externalPaymentId: d.id, status: "cancelled", amountMinor: String(totals.total ?? "0") };
      case "adjustment.created":
      case "adjustment.updated": {
        const isRefund = d.action === "refund" || d.action === "chargeback";
        if (!isRefund) return { ...base, canonicalType: "Unmapped" };
        return {
          ...base,
          canonicalType: d.action === "chargeback" ? "ChargebackReceived" : "PaymentPartiallyRefunded",
          externalPaymentId: d.transaction_id ?? null,
          externalRefundId: d.id,
          refundedMinor: String(d.totals?.total ?? "0"),
          amountMinor: String(d.totals?.total ?? "0"),
          status: d.action === "chargeback" ? "chargeback" : "partially_refunded",
        };
      }
      case "subscription.created":
        return { ...base, canonicalType: "SubscriptionCreated", externalSubscriptionId: d.id };
      case "subscription.updated":
      case "subscription.resumed":
      case "subscription.paused":
        return { ...base, canonicalType: "SubscriptionUpdated", externalSubscriptionId: d.id };
      case "subscription.canceled":
        return { ...base, canonicalType: "SubscriptionCancelled", externalSubscriptionId: d.id };
      case "payout.paid":
        return { ...base, canonicalType: "SettlementReceived", externalPayoutId: d.id, amountMinor: String(d.amount ?? "0") };
      default:
        return { ...base, canonicalType: "Unmapped" };
    }
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();
    try {
      const res = await this.call<any>("GET", "/event-types");
      return { healthy: true, latencyMs: res.latencyMs, checkedAt: new Date().toISOString() };
    } catch (err) {
      return {
        healthy: false,
        latencyMs: Date.now() - started,
        checkedAt: new Date().toISOString(),
        detail: err instanceof PaymentError ? err.code : (err as Error).message,
      };
    }
  }
}
