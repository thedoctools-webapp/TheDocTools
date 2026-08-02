// Phase 8 | Stripe adapter.
//
// Every Stripe-specific concept lives here: Payment Intents, Setup Intents,
// Checkout Sessions, Customer Portal, Subscriptions, Invoices, Refunds,
// Balance Transactions, Payouts, Stripe Tax, Radar risk, 3DS next actions.
// Nothing above this file knows Stripe exists.

import {
  type CanonicalCustomer, type CanonicalInvoice, type CanonicalPayment, type CanonicalPaymentMethod,
  type CanonicalRefund, type CanonicalSettlement, type CanonicalSubscription, type CanonicalTransaction,
  type CreatePaymentInput, type CreateSubscriptionInput, type CustomerInput, type MoneyInput,
  type NormalizedEvent, type OperationContext, type PaymentEnvironment, type PaymentProviderAdapter,
  type PaymentStatus, type ProviderHealth, type RefundPaymentInput, type RefundStatus,
  type UpdateSubscriptionInput, type VerifiedWebhook,
  PaymentError, notConfigured,
} from "./types.ts";
import { form, hmacSha256Hex, providerCall, timingSafeEqual, withinReplayWindow } from "./http.ts";

const API = "https://api.stripe.com/v1";
const API_VERSION = "2024-06-20";

/** Stripe status -> canonical status. The only place this mapping exists. */
const PI_STATUS: Record<string, PaymentStatus> = {
  requires_payment_method: "pending",
  requires_confirmation: "pending",
  requires_action: "requires_action",
  processing: "capturing",
  requires_capture: "authorized",
  succeeded: "captured",
  canceled: "cancelled",
};

const CHARGE_STATUS: Record<string, PaymentStatus> = {
  pending: "pending",
  succeeded: "captured",
  failed: "failed",
};

const REFUND_STATUS: Record<string, RefundStatus> = {
  pending: "pending",
  requires_action: "pending",
  succeeded: "succeeded",
  failed: "failed",
  canceled: "cancelled",
};

export class StripeAdapter implements PaymentProviderAdapter {
  readonly kind = "stripe" as const;
  readonly environment: PaymentEnvironment;
  readonly capabilities = {
    authorizeCapture: true,
    partialRefund: true,
    subscriptions: true,
    hostedCheckout: true,
    customerPortal: true,
    usageBilling: true,
    providerManagedTax: true,
    merchantOfRecord: false,
    threeDs: true,
  };

  private readonly secret: string;

  constructor(opts: { secretKey?: string | null; environment?: PaymentEnvironment } = {}) {
    const key = opts.secretKey ?? Deno.env.get("STRIPE_SECRET_KEY") ?? "";
    if (!key) throw notConfigured("stripe", "STRIPE_SECRET_KEY");
    this.secret = key;
    this.environment = opts.environment ?? (key.startsWith("sk_live") ? "live" : "sandbox");
  }

  private async call<T>(
    method: "GET" | "POST" | "DELETE",
    path: string,
    body?: URLSearchParams,
    ctx?: OperationContext,
  ) {
    return providerCall<T>({
      providerKind: "stripe",
      method,
      url: `${API}${path}`,
      headers: {
        authorization: `Bearer ${this.secret}`,
        "stripe-version": API_VERSION,
        ...(body ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      },
      body,
      idempotencyHeader: ctx?.idempotencyKey && method === "POST"
        ? { name: "idempotency-key", value: ctx.idempotencyKey }
        : undefined,
    });
  }

  // ---------------- customers ----------------
  async createCustomer(input: CustomerInput, ctx: OperationContext): Promise<CanonicalCustomer> {
    const body = form({
      email: input.email,
      name: input.name,
      "address[country]": input.address?.country ?? input.country,
      "address[line1]": input.address?.line1,
      "address[city]": input.address?.city,
      "address[postal_code]": input.address?.postalCode,
    });
    for (const [k, v] of Object.entries(input.metadata ?? {})) body.set(`metadata[${k}]`, v);
    const res = await this.call<any>("POST", "/customers", body, ctx);
    return this.toCustomer(res.body);
  }

  async updateCustomer(id: string, input: CustomerInput, ctx: OperationContext): Promise<CanonicalCustomer> {
    const body = form({ email: input.email, name: input.name, "address[country]": input.address?.country });
    for (const [k, v] of Object.entries(input.metadata ?? {})) body.set(`metadata[${k}]`, v);
    const res = await this.call<any>("POST", `/customers/${encodeURIComponent(id)}`, body, ctx);
    return this.toCustomer(res.body);
  }

  private toCustomer(c: any): CanonicalCustomer {
    return { externalCustomerId: c.id, email: c.email ?? null, name: c.name ?? null, country: c.address?.country ?? null, raw: c };
  }

  // ---------------- payments ----------------
  async createPayment(input: CreatePaymentInput, ctx: OperationContext): Promise<CanonicalPayment> {
    return this.intent(input, ctx, input.captureMethod === "manual" ? "manual" : "automatic");
  }

  async authorizePayment(input: CreatePaymentInput, ctx: OperationContext): Promise<CanonicalPayment> {
    return this.intent(input, ctx, "manual");
  }

  private async intent(input: CreatePaymentInput, ctx: OperationContext, capture: "manual" | "automatic") {
    const body = form({
      amount: input.amount.amountMinor,
      currency: input.amount.currency.toLowerCase(),
      customer: input.customerRef ?? undefined,
      payment_method: input.paymentMethodRef ?? undefined,
      capture_method: capture,
      description: input.description,
      statement_descriptor_suffix: input.statementDescriptor?.slice(0, 22),
      confirm: input.paymentMethodRef ? "true" : undefined,
      off_session: input.offSession ? "true" : undefined,
      return_url: input.returnUrl,
      "automatic_payment_methods[enabled]": input.paymentMethodRef ? undefined : "true",
    });
    if (input.requestThreeDs) {
      body.set("payment_method_options[card][request_three_d_secure]", "any");
    }
    for (const [k, v] of Object.entries(input.metadata ?? {})) body.set(`metadata[${k}]`, v);
    const res = await this.call<any>("POST", "/payment_intents", body, ctx);
    return this.toPayment(res.body);
  }

  async capturePayment(id: string, amount: MoneyInput | undefined, ctx: OperationContext): Promise<CanonicalPayment> {
    const body = form({ amount_to_capture: amount?.amountMinor });
    const res = await this.call<any>("POST", `/payment_intents/${encodeURIComponent(id)}/capture`, body, ctx);
    return this.toPayment(res.body);
  }

  async cancelPayment(id: string, reason: string | undefined, ctx: OperationContext): Promise<CanonicalPayment> {
    const allowed = new Set(["duplicate", "fraudulent", "requested_by_customer", "abandoned"]);
    const body = form({ cancellation_reason: reason && allowed.has(reason) ? reason : undefined });
    const res = await this.call<any>("POST", `/payment_intents/${encodeURIComponent(id)}/cancel`, body, ctx);
    return this.toPayment(res.body);
  }

  async refundPayment(input: RefundPaymentInput, ctx: OperationContext): Promise<CanonicalRefund> {
    const reasonMap: Record<string, string> = {
      duplicate: "duplicate", fraudulent: "fraudulent", requested_by_customer: "requested_by_customer",
    };
    const body = form({
      payment_intent: input.externalPaymentId,
      amount: input.amount?.amountMinor,
      reason: input.reason ? reasonMap[input.reason] : undefined,
    });
    for (const [k, v] of Object.entries(input.metadata ?? {})) body.set(`metadata[${k}]`, v);
    const res = await this.call<any>("POST", "/refunds", body, ctx);
    const r = res.body;
    return {
      externalRefundId: r.id,
      status: REFUND_STATUS[r.status] ?? "pending",
      amountMinor: String(r.amount),
      currency: String(r.currency).toUpperCase(),
      reason: r.reason ?? null,
      failureCode: r.failure_reason ?? null,
      failureMessage: r.failure_reason ?? null,
      raw: r,
    };
  }

  async retrievePayment(id: string): Promise<CanonicalPayment> {
    const res = await this.call<any>("GET", `/payment_intents/${encodeURIComponent(id)}?expand[]=latest_charge&expand[]=latest_charge.balance_transaction`);
    return this.toPayment(res.body);
  }

  private toPayment(pi: any): CanonicalPayment {
    const charge = typeof pi.latest_charge === "object" ? pi.latest_charge : null;
    const bt = charge && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
    const status: PaymentStatus =
      charge?.status === "failed" ? "failed" : (PI_STATUS[pi.status] ?? CHARGE_STATUS[charge?.status] ?? "pending");
    const refunded = BigInt(charge?.amount_refunded ?? 0);
    const captured = BigInt(charge?.amount_captured ?? (status === "captured" ? pi.amount_received ?? 0 : 0));
    let finalStatus = status;
    if (refunded > 0n && captured > 0n) finalStatus = refunded >= captured ? "refunded" : "partially_refunded";
    if (charge?.disputed) finalStatus = "disputed";

    return {
      externalPaymentId: pi.id,
      status: finalStatus,
      externalStatus: String(pi.status ?? charge?.status ?? "unknown"),
      amountMinor: String(pi.amount ?? charge?.amount ?? 0),
      currency: String(pi.currency ?? charge?.currency ?? "usd").toUpperCase(),
      amountAuthorizedMinor: pi.status === "requires_capture" ? String(pi.amount) : undefined,
      amountCapturedMinor: String(captured),
      amountRefundedMinor: String(refunded),
      feeMinor: bt ? String(bt.fee ?? 0) : undefined,
      settlementCurrency: bt?.currency ? String(bt.currency).toUpperCase() : null,
      settlementAmountMinor: bt ? String(bt.net ?? 0) : null,
      exchangeRate: bt?.exchange_rate != null ? String(bt.exchange_rate) : null,
      requiresAction: pi.status === "requires_action",
      nextAction: pi.next_action
        ? {
            kind: pi.next_action.type === "redirect_to_url" ? "redirect" : "three_ds",
            url: pi.next_action.redirect_to_url?.url,
            clientSecret: pi.client_secret ?? undefined,
            data: pi.next_action,
          }
        : null,
      threeDsStatus: charge?.payment_method_details?.card?.three_d_secure?.result ?? null,
      paymentMethod: charge?.payment_method_details ? this.toPaymentMethod(charge) : null,
      providerRisk: charge?.outcome
        ? { score: charge.outcome.risk_score ?? null, level: charge.outcome.risk_level ?? null, raw: charge.outcome }
        : null,
      failureCode: pi.last_payment_error?.code ?? charge?.failure_code ?? null,
      failureMessage: pi.last_payment_error?.message ?? charge?.failure_message ?? null,
      createdAt: pi.created ? new Date(pi.created * 1000).toISOString() : null,
      raw: pi,
    };
  }

  private toPaymentMethod(charge: any): CanonicalPaymentMethod {
    const d = charge.payment_method_details ?? {};
    const card = d.card ?? d.card_present ?? null;
    return {
      externalPaymentMethodId: String(charge.payment_method ?? ""),
      type: String(d.type ?? "card"),
      brand: card?.brand ?? null,
      lastFour: card?.last4 ?? d.us_bank_account?.last4 ?? null,
      expMonth: card?.exp_month ?? null,
      expYear: card?.exp_year ?? null,
      wallet: card?.wallet?.type ?? null,
      bankName: d.us_bank_account?.bank_name ?? null,
      country: card?.country ?? null,
      fingerprint: card?.fingerprint ?? null,
      raw: d,
    };
  }

  // ---------------- subscriptions ----------------
  async createSubscription(input: CreateSubscriptionInput, ctx: OperationContext): Promise<CanonicalSubscription> {
    const body = form({
      customer: input.customerRef,
      default_payment_method: input.paymentMethodRef ?? undefined,
      trial_period_days: input.trialDays,
      proration_behavior: input.prorate === false ? "none" : "create_prorations",
      "automatic_tax[enabled]": "true",
      "payment_settings[save_default_payment_method]": "on_subscription",
      expand: undefined,
    });
    input.items.forEach((it, i) => {
      body.set(`items[${i}][price]`, it.priceRef);
      body.set(`items[${i}][quantity]`, String(it.quantity));
    });
    for (const [k, v] of Object.entries(input.metadata ?? {})) body.set(`metadata[${k}]`, v);
    const res = await this.call<any>("POST", "/subscriptions", body, ctx);
    return this.toSubscription(res.body);
  }

  async updateSubscription(input: UpdateSubscriptionInput, ctx: OperationContext): Promise<CanonicalSubscription> {
    const body = form({
      cancel_at_period_end: input.cancelAtPeriodEnd === undefined ? undefined : String(input.cancelAtPeriodEnd),
      proration_behavior: input.prorate === false ? "none" : "create_prorations",
    });
    (input.items ?? []).forEach((it, i) => {
      body.set(`items[${i}][price]`, it.priceRef);
      body.set(`items[${i}][quantity]`, String(it.quantity));
    });
    for (const [k, v] of Object.entries(input.metadata ?? {})) body.set(`metadata[${k}]`, v);
    const res = await this.call<any>("POST", `/subscriptions/${encodeURIComponent(input.externalSubscriptionId)}`, body, ctx);
    return this.toSubscription(res.body);
  }

  async cancelSubscription(id: string, atPeriodEnd: boolean, ctx: OperationContext): Promise<CanonicalSubscription> {
    if (atPeriodEnd) {
      const res = await this.call<any>("POST", `/subscriptions/${encodeURIComponent(id)}`, form({ cancel_at_period_end: "true" }), ctx);
      return this.toSubscription(res.body);
    }
    const res = await this.call<any>("DELETE", `/subscriptions/${encodeURIComponent(id)}`);
    return this.toSubscription(res.body);
  }

  private toSubscription(s: any): CanonicalSubscription {
    return {
      externalSubscriptionId: s.id,
      status: String(s.status),
      currency: String(s.currency ?? "usd").toUpperCase(),
      currentPeriodStart: s.current_period_start ? new Date(s.current_period_start * 1000).toISOString() : null,
      currentPeriodEnd: s.current_period_end ? new Date(s.current_period_end * 1000).toISOString() : null,
      cancelAtPeriodEnd: !!s.cancel_at_period_end,
      items: (s.items?.data ?? []).map((it: any) => ({ priceRef: it.price?.id, quantity: it.quantity ?? 1 })),
      raw: s,
    };
  }

  // ---------------- reads ----------------
  async retrieveInvoice(id: string): Promise<CanonicalInvoice> {
    const res = await this.call<any>("GET", `/invoices/${encodeURIComponent(id)}`);
    const i = res.body;
    return {
      externalInvoiceId: i.id,
      status: String(i.status),
      amountDueMinor: String(i.amount_due ?? 0),
      amountPaidMinor: String(i.amount_paid ?? 0),
      currency: String(i.currency ?? "usd").toUpperCase(),
      taxMinor: String(i.tax ?? 0),
      hostedUrl: i.hosted_invoice_url ?? null,
      pdfUrl: i.invoice_pdf ?? null,
      periodStart: i.period_start ? new Date(i.period_start * 1000).toISOString() : null,
      periodEnd: i.period_end ? new Date(i.period_end * 1000).toISOString() : null,
      raw: i,
    };
  }

  async retrieveTransaction(id: string): Promise<CanonicalTransaction> {
    const res = await this.call<any>("GET", `/balance_transactions/${encodeURIComponent(id)}`);
    return this.toTransaction(res.body);
  }

  async listTransactions(range: { from: string; to: string; cursor?: string; limit?: number }) {
    const qs = new URLSearchParams({
      limit: String(Math.min(range.limit ?? 100, 100)),
      "created[gte]": String(Math.floor(new Date(range.from).getTime() / 1000)),
      "created[lte]": String(Math.floor(new Date(range.to).getTime() / 1000)),
    });
    if (range.cursor) qs.set("starting_after", range.cursor);
    const res = await this.call<any>("GET", `/balance_transactions?${qs}`);
    const data: any[] = res.body?.data ?? [];
    return {
      transactions: data.map((t) => this.toTransaction(t)),
      nextCursor: res.body?.has_more && data.length ? data[data.length - 1].id : null,
    };
  }

  private toTransaction(t: any): CanonicalTransaction {
    const kindMap: Record<string, CanonicalTransaction["kind"]> = {
      charge: "sale", payment: "sale", refund: "refund", payment_refund: "refund",
      adjustment: "chargeback", stripe_fee: "fee", payout: "payout",
      payment_failure_refund: "refund", transfer: "payout",
    };
    return {
      externalTransactionId: t.id,
      kind: kindMap[t.type] ?? "adjustment",
      amountMinor: String(Math.abs(t.amount ?? 0)),
      currency: String(t.currency ?? "usd").toUpperCase(),
      feeMinor: String(t.fee ?? 0),
      netMinor: String(t.net ?? 0),
      settlementCurrency: String(t.currency ?? "usd").toUpperCase(),
      settlementAmountMinor: String(t.net ?? 0),
      exchangeRate: t.exchange_rate != null ? String(t.exchange_rate) : null,
      occurredAt: new Date((t.created ?? 0) * 1000).toISOString(),
      settledAt: t.available_on ? new Date(t.available_on * 1000).toISOString() : null,
      raw: t,
    };
  }

  async listSettlements(range: { from: string; to: string }): Promise<CanonicalSettlement[]> {
    const qs = new URLSearchParams({
      limit: "100",
      "created[gte]": String(Math.floor(new Date(range.from).getTime() / 1000)),
      "created[lte]": String(Math.floor(new Date(range.to).getTime() / 1000)),
    });
    const res = await this.call<any>("GET", `/payouts?${qs}`);
    return (res.body?.data ?? []).map((p: any) => ({
      externalPayoutId: p.id,
      currency: String(p.currency).toUpperCase(),
      grossMinor: String(p.amount ?? 0),
      feeMinor: "0",
      taxMinor: "0",
      refundMinor: "0",
      adjustmentMinor: "0",
      netMinor: String(p.amount ?? 0),
      status: String(p.status),
      settlementDate: p.arrival_date ? new Date(p.arrival_date * 1000).toISOString().slice(0, 10) : null,
      periodStart: null,
      periodEnd: null,
      transactionCount: 0,
      raw: p,
    }));
  }

  // ---------------- hosted surfaces ----------------
  async createCheckoutSession(
    input: CreatePaymentInput & { customerRef?: string | null },
    ctx: OperationContext,
  ) {
    const recurring = (input.priceRefs?.length ?? 0) > 0 && input.metadata?.mode === "subscription";
    const body = form({
      mode: recurring ? "subscription" : "payment",
      customer: input.customerRef ?? undefined,
      success_url: input.returnUrl,
      cancel_url: input.cancelUrl ?? input.returnUrl,
      "automatic_tax[enabled]": "true",
      client_reference_id: ctx.operationId,
      currency: input.priceRefs?.length ? undefined : input.amount.currency.toLowerCase(),
    });
    if (input.priceRefs?.length) {
      input.priceRefs.forEach((p, i) => {
        body.set(`line_items[${i}][price]`, p.priceRef);
        body.set(`line_items[${i}][quantity]`, String(p.quantity));
      });
    } else {
      body.set("line_items[0][quantity]", "1");
      body.set("line_items[0][price_data][currency]", input.amount.currency.toLowerCase());
      body.set("line_items[0][price_data][unit_amount]", input.amount.amountMinor);
      body.set("line_items[0][price_data][product_data][name]", input.description ?? "DocTools purchase");
    }
    for (const [k, v] of Object.entries(input.metadata ?? {})) body.set(`metadata[${k}]`, v);
    const res = await this.call<any>("POST", "/checkout/sessions", body, ctx);
    return { url: String(res.body.url), externalSessionId: String(res.body.id), raw: res.body };
  }

  async createCustomerPortalSession(externalCustomerId: string, returnUrl: string) {
    const res = await this.call<any>(
      "POST",
      "/billing_portal/sessions",
      form({ customer: externalCustomerId, return_url: returnUrl }),
    );
    return { url: String(res.body.url) };
  }

  async reportUsage(input: { subscriptionItemRef: string; quantity: number; timestamp?: string }, ctx: OperationContext) {
    const res = await this.call<any>(
      "POST",
      `/subscription_items/${encodeURIComponent(input.subscriptionItemRef)}/usage_records`,
      form({
        quantity: input.quantity,
        timestamp: input.timestamp ? Math.floor(new Date(input.timestamp).getTime() / 1000) : undefined,
        action: "increment",
      }),
      ctx,
    );
    return { accepted: true, raw: res.body };
  }

  // ---------------- webhooks ----------------
  async verifyWebhook(rawBody: string, headers: Headers, secrets: string[]): Promise<VerifiedWebhook> {
    const header = headers.get("stripe-signature") ?? "";
    const parts = header.split(",").map((p) => p.trim().split("="));
    const t = parts.find((p) => p[0] === "t")?.[1] ?? "";
    const signatures = parts.filter((p) => p[0] === "v1").map((p) => p[1]);
    const fail = (reason: string): VerifiedWebhook =>
      ({ valid: false, reason, externalEventId: null, eventType: null, eventTimestamp: null, payload: null });

    if (!t || signatures.length === 0) return fail("missing_signature_header");
    if (!withinReplayWindow(Number(t))) return fail("timestamp_outside_tolerance");

    let matched = false;
    for (const secret of secrets.filter(Boolean)) {
      const expected = await hmacSha256Hex(secret, `${t}.${rawBody}`);
      if (signatures.some((s) => timingSafeEqual(s, expected))) { matched = true; break; }
    }
    if (!matched) return fail("signature_mismatch");

    let payload: any;
    try { payload = JSON.parse(rawBody); } catch { return fail("invalid_json"); }
    return {
      valid: true,
      externalEventId: payload?.id ?? null,
      eventType: payload?.type ?? null,
      eventTimestamp: payload?.created ? new Date(payload.created * 1000).toISOString() : null,
      apiVersion: payload?.api_version ?? null,
      payload,
    };
  }

  normalizeEvent(eventType: string, payload: any): NormalizedEvent {
    const obj = payload?.data?.object ?? {};
    const base = {
      occurredAt: payload?.created ? new Date(payload.created * 1000).toISOString() : null,
      currency: obj.currency ? String(obj.currency).toUpperCase() : null,
      data: { stripe_event: eventType, object_id: obj.id },
    };

    switch (eventType) {
      case "payment_intent.created":
        return { ...base, canonicalType: "PaymentCreated", externalPaymentId: obj.id, status: "pending", amountMinor: String(obj.amount ?? 0) };
      case "payment_intent.requires_action":
        return { ...base, canonicalType: "PaymentRequiresAction", externalPaymentId: obj.id, status: "requires_action", amountMinor: String(obj.amount ?? 0) };
      case "payment_intent.amount_capturable_updated":
        return { ...base, canonicalType: "PaymentAuthorized", externalPaymentId: obj.id, status: "authorized", amountMinor: String(obj.amount ?? 0) };
      case "payment_intent.succeeded":
        return { ...base, canonicalType: "PaymentCaptured", externalPaymentId: obj.id, status: "captured",
                 amountMinor: String(obj.amount ?? 0), capturedMinor: String(obj.amount_received ?? obj.amount ?? 0) };
      case "payment_intent.payment_failed":
        return { ...base, canonicalType: "PaymentFailed", externalPaymentId: obj.id, status: "failed",
                 amountMinor: String(obj.amount ?? 0),
                 failureCode: obj.last_payment_error?.code ?? null,
                 failureMessage: obj.last_payment_error?.message ?? null };
      case "payment_intent.canceled":
        return { ...base, canonicalType: "PaymentCancelled", externalPaymentId: obj.id, status: "cancelled", amountMinor: String(obj.amount ?? 0) };
      case "charge.refunded": {
        const refunded = BigInt(obj.amount_refunded ?? 0);
        const captured = BigInt(obj.amount_captured ?? obj.amount ?? 0);
        const full = captured > 0n && refunded >= captured;
        return {
          ...base,
          canonicalType: full ? "PaymentRefunded" : "PaymentPartiallyRefunded",
          externalPaymentId: obj.payment_intent ?? obj.id,
          status: full ? "refunded" : "partially_refunded",
          amountMinor: String(obj.amount ?? 0),
          capturedMinor: String(captured),
          refundedMinor: String(refunded),
        };
      }
      case "charge.dispute.created":
        return { ...base, canonicalType: "PaymentDisputed", externalPaymentId: obj.payment_intent ?? null, status: "disputed",
                 amountMinor: String(obj.amount ?? 0) };
      case "charge.dispute.closed":
        return { ...base, canonicalType: obj.status === "lost" ? "ChargebackReceived" : "PaymentDisputed",
                 externalPaymentId: obj.payment_intent ?? null, status: obj.status === "lost" ? "chargeback" : "captured",
                 amountMinor: String(obj.amount ?? 0) };
      case "review.opened":
        return { ...base, canonicalType: "FraudReviewRequested", externalPaymentId: obj.payment_intent ?? null,
                 providerRisk: { level: obj.reason ?? null } };
      case "customer.subscription.created":
        return { ...base, canonicalType: "SubscriptionCreated", externalSubscriptionId: obj.id };
      case "customer.subscription.updated":
        return { ...base, canonicalType: "SubscriptionUpdated", externalSubscriptionId: obj.id };
      case "customer.subscription.deleted":
        return { ...base, canonicalType: "SubscriptionCancelled", externalSubscriptionId: obj.id };
      case "invoice.paid":
        return { ...base, canonicalType: "InvoicePaid", externalInvoiceId: obj.id,
                 externalPaymentId: obj.payment_intent ?? null, amountMinor: String(obj.amount_paid ?? 0),
                 taxMinor: String(obj.tax ?? 0) };
      case "invoice.payment_failed":
        return { ...base, canonicalType: "InvoicePaymentFailed", externalInvoiceId: obj.id,
                 externalPaymentId: obj.payment_intent ?? null, amountMinor: String(obj.amount_due ?? 0) };
      case "payout.paid":
        return { ...base, canonicalType: "SettlementReceived", externalPayoutId: obj.id, amountMinor: String(obj.amount ?? 0) };
      default:
        return { ...base, canonicalType: "Unmapped" };
    }
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();
    try {
      const res = await this.call<any>("GET", "/balance");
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
