// Phase 8 | PayPal adapter (Orders v2, Payments v2, Subscriptions v1).
//
// PayPal-specific concepts confined here: OAuth2 client-credentials tokens,
// Orders with intent AUTHORIZE/CAPTURE, authorization ids distinct from
// capture ids, and webhook verification performed server-side by PayPal's
// own verify-webhook-signature endpoint (PayPal signs with a certificate
// chain, so local HMAC verification is not possible).

import {
  type CanonicalCustomer, type CanonicalInvoice, type CanonicalPayment, type CanonicalRefund,
  type CanonicalSettlement, type CanonicalSubscription, type CanonicalTransaction,
  type CreatePaymentInput, type CreateSubscriptionInput, type CustomerInput, type MoneyInput,
  type NormalizedEvent, type OperationContext, type PaymentEnvironment, type PaymentProviderAdapter,
  type PaymentStatus, type ProviderHealth, type RefundPaymentInput, type UpdateSubscriptionInput,
  type VerifiedWebhook,
  PaymentError, notConfigured, unsupported,
} from "../types.ts";
import { providerCall } from "../http.ts";
import { minorUnitExponent } from "../money.ts";

const ORDER_STATUS: Record<string, PaymentStatus> = {
  CREATED: "created",
  SAVED: "pending",
  PAYER_ACTION_REQUIRED: "requires_action",
  APPROVED: "pending",
  VOIDED: "cancelled",
  COMPLETED: "captured",
};

const CAPTURE_STATUS: Record<string, PaymentStatus> = {
  COMPLETED: "captured",
  PENDING: "capturing",
  DECLINED: "failed",
  FAILED: "failed",
  REFUNDED: "refunded",
  PARTIALLY_REFUNDED: "partially_refunded",
};

export class PayPalAdapter implements PaymentProviderAdapter {
  readonly kind = "paypal" as const;
  readonly environment: PaymentEnvironment;
  readonly capabilities = {
    authorizeCapture: true,
    partialRefund: true,
    subscriptions: true,
    hostedCheckout: true,
    customerPortal: false,
    usageBilling: false,
    providerManagedTax: false,
    merchantOfRecord: false,
    threeDs: true,
  };

  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly webhookId: string | null;
  private readonly base: string;
  private token: { value: string; expiresAt: number } | null = null;

  constructor(opts: {
    clientId?: string | null;
    clientSecret?: string | null;
    webhookId?: string | null;
    environment?: PaymentEnvironment;
  } = {}) {
    const id = opts.clientId ?? Deno.env.get("PAYPAL_CLIENT_ID") ?? "";
    const secret = opts.clientSecret ?? Deno.env.get("PAYPAL_CLIENT_SECRET") ?? "";
    if (!id) throw notConfigured("paypal", "PAYPAL_CLIENT_ID");
    if (!secret) throw notConfigured("paypal", "PAYPAL_CLIENT_SECRET");
    this.clientId = id;
    this.clientSecret = secret;
    this.webhookId = opts.webhookId ?? Deno.env.get("PAYPAL_WEBHOOK_ID") ?? null;
    this.environment = opts.environment ?? (Deno.env.get("PAYPAL_ENV") === "live" ? "live" : "sandbox");
    this.base = this.environment === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now() + 30_000) return this.token.value;
    const basic = btoa(`${this.clientId}:${this.clientSecret}`);
    const res = await providerCall<any>({
      providerKind: "paypal",
      method: "POST",
      url: `${this.base}/v1/oauth2/token`,
      headers: { authorization: `Basic ${basic}`, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials" }),
    });
    const value = String(res.body?.access_token ?? "");
    if (!value) throw new PaymentError({ code: "provider_rejected", message: "PayPal returned no access token", status: 502 });
    this.token = { value, expiresAt: Date.now() + Number(res.body?.expires_in ?? 3000) * 1000 };
    return value;
  }

  private async call<T>(
    method: "GET" | "POST" | "PATCH",
    path: string,
    body?: unknown,
    ctx?: OperationContext,
  ) {
    const token = await this.accessToken();
    return providerCall<T>({
      providerKind: "paypal",
      method,
      url: `${this.base}${path}`,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body ? { "content-type": "application/json" } : {}),
        prefer: "return=representation",
      },
      body: body ? JSON.stringify(body) : undefined,
      idempotencyHeader: ctx?.idempotencyKey && method === "POST"
        ? { name: "paypal-request-id", value: ctx.idempotencyKey }
        : undefined,
      timeoutMs: 20_000,
    });
  }

  /** PayPal amounts are decimal strings; convert from minor units exactly. */
  private toDecimal(amountMinor: string, currency: string): string {
    const exp = minorUnitExponent(currency);
    const neg = amountMinor.startsWith("-");
    const digits = (neg ? amountMinor.slice(1) : amountMinor).padStart(exp + 1, "0");
    const whole = digits.slice(0, digits.length - exp) || "0";
    const frac = exp ? digits.slice(digits.length - exp) : "";
    return `${neg ? "-" : ""}${whole}${exp ? `.${frac}` : ""}`;
  }

  private fromDecimal(value: string | undefined, currency: string): string {
    if (!value) return "0";
    const exp = minorUnitExponent(currency);
    const neg = value.startsWith("-");
    const [w, f = ""] = (neg ? value.slice(1) : value).split(".");
    const frac = (f + "0".repeat(exp)).slice(0, exp);
    return `${neg ? "-" : ""}${BigInt(w + frac).toString()}`;
  }

  // ---------------- customers ----------------
  // PayPal has no first-class customer object for Orders; the canonical
  // customer id is the vaulted payment-token customer id when present.
  async createCustomer(input: CustomerInput, _ctx: OperationContext): Promise<CanonicalCustomer> {
    if (!input.email) {
      throw new PaymentError({ code: "invalid_request", message: "PayPal customer profiles require an email" });
    }
    const customerId = `paypal_customer_${await shortHash(input.email)}`;
    return { externalCustomerId: customerId, email: input.email, name: input.name ?? null, country: input.country ?? null, raw: { synthetic_profile: true } };
  }

  async updateCustomer(id: string, input: CustomerInput, _ctx: OperationContext): Promise<CanonicalCustomer> {
    return { externalCustomerId: id, email: input.email ?? null, name: input.name ?? null, country: input.country ?? null, raw: { synthetic_profile: true } };
  }

  // ---------------- payments ----------------
  createPayment(input: CreatePaymentInput, ctx: OperationContext): Promise<CanonicalPayment> {
    return this.order(input, ctx, input.captureMethod === "manual" ? "AUTHORIZE" : "CAPTURE");
  }

  authorizePayment(input: CreatePaymentInput, ctx: OperationContext): Promise<CanonicalPayment> {
    return this.order(input, ctx, "AUTHORIZE");
  }

  private async order(input: CreatePaymentInput, ctx: OperationContext, intent: "AUTHORIZE" | "CAPTURE") {
    const res = await this.call<any>("POST", "/v2/checkout/orders", {
      intent,
      purchase_units: [{
        reference_id: ctx.operationId ?? undefined,
        custom_id: ctx.operationId ?? undefined,
        description: input.description?.slice(0, 127),
        amount: {
          currency_code: input.amount.currency,
          value: this.toDecimal(input.amount.amountMinor, input.amount.currency),
        },
      }],
      payment_source: {
        paypal: {
          experience_context: {
            return_url: input.returnUrl,
            cancel_url: input.cancelUrl ?? input.returnUrl,
            user_action: "PAY_NOW",
            shipping_preference: "NO_SHIPPING",
          },
        },
      },
    }, ctx);
    return this.toPayment(res.body);
  }

  async capturePayment(id: string, amount: MoneyInput | undefined, ctx: OperationContext): Promise<CanonicalPayment> {
    // `id` is an authorization id when the order used intent AUTHORIZE.
    const isAuth = id.length <= 20 && !id.startsWith("ORDER");
    if (isAuth) {
      const res = await this.call<any>("POST", `/v2/payments/authorizations/${encodeURIComponent(id)}/capture`,
        amount ? { amount: { currency_code: amount.currency, value: this.toDecimal(amount.amountMinor, amount.currency) }, final_capture: !amount } : {}, ctx);
      return this.toCaptureAsPayment(res.body, id);
    }
    const res = await this.call<any>("POST", `/v2/checkout/orders/${encodeURIComponent(id)}/capture`, {}, ctx);
    return this.toPayment(res.body);
  }

  async cancelPayment(id: string, _reason: string | undefined, ctx: OperationContext): Promise<CanonicalPayment> {
    await this.call<any>("POST", `/v2/payments/authorizations/${encodeURIComponent(id)}/void`, {}, ctx);
    const res = await this.call<any>("GET", `/v2/payments/authorizations/${encodeURIComponent(id)}`);
    return this.toCaptureAsPayment(res.body, id);
  }

  async refundPayment(input: RefundPaymentInput, ctx: OperationContext): Promise<CanonicalRefund> {
    const captureId = await this.resolveCaptureId(input.externalPaymentId);
    const body = input.amount
      ? { amount: { currency_code: input.amount.currency, value: this.toDecimal(input.amount.amountMinor, input.amount.currency) }, note_to_payer: input.reason?.slice(0, 255) }
      : { note_to_payer: input.reason?.slice(0, 255) };
    const res = await this.call<any>("POST", `/v2/payments/captures/${encodeURIComponent(captureId)}/refund`, body, ctx);
    const r = res.body;
    const currency = String(r?.amount?.currency_code ?? input.amount?.currency ?? "USD").toUpperCase();
    return {
      externalRefundId: String(r?.id),
      status: r?.status === "COMPLETED" ? "succeeded" : r?.status === "CANCELLED" ? "cancelled" : r?.status === "FAILED" ? "failed" : "pending",
      amountMinor: this.fromDecimal(r?.amount?.value, currency),
      currency,
      reason: input.reason ?? null,
      raw: r,
    };
  }

  private async resolveCaptureId(externalPaymentId: string): Promise<string> {
    // Accept either an order id or a capture id.
    try {
      const order = await this.call<any>("GET", `/v2/checkout/orders/${encodeURIComponent(externalPaymentId)}`);
      const cap = order.body?.purchase_units?.[0]?.payments?.captures?.[0]?.id;
      if (cap) return String(cap);
    } catch (err) {
      if (!(err instanceof PaymentError) || err.status !== 404) throw err;
    }
    return externalPaymentId;
  }

  async retrievePayment(id: string): Promise<CanonicalPayment> {
    try {
      const res = await this.call<any>("GET", `/v2/checkout/orders/${encodeURIComponent(id)}`);
      return this.toPayment(res.body);
    } catch (err) {
      if (err instanceof PaymentError && err.status === 404) {
        const res = await this.call<any>("GET", `/v2/payments/captures/${encodeURIComponent(id)}`);
        return this.toCaptureAsPayment(res.body, id);
      }
      throw err;
    }
  }

  private toPayment(o: any): CanonicalPayment {
    const pu = o?.purchase_units?.[0] ?? {};
    const capture = pu?.payments?.captures?.[0] ?? null;
    const auth = pu?.payments?.authorizations?.[0] ?? null;
    const currency = String(pu?.amount?.currency_code ?? capture?.amount?.currency_code ?? "USD").toUpperCase();
    let status: PaymentStatus = ORDER_STATUS[String(o?.status)] ?? "pending";
    if (capture) status = CAPTURE_STATUS[String(capture.status)] ?? status;
    else if (auth) status = auth.status === "VOIDED" ? "cancelled" : auth.status === "CREATED" ? "authorized" : status;

    const breakdown = capture?.seller_receivable_breakdown ?? null;
    const approve = (o?.links ?? []).find((l: any) => l.rel === "payer-action" || l.rel === "approve");
    return {
      externalPaymentId: String(o?.id),
      status,
      externalStatus: String(capture?.status ?? auth?.status ?? o?.status ?? "unknown"),
      amountMinor: this.fromDecimal(pu?.amount?.value ?? capture?.amount?.value, currency),
      currency,
      amountAuthorizedMinor: auth ? this.fromDecimal(auth?.amount?.value, currency) : undefined,
      amountCapturedMinor: capture ? this.fromDecimal(capture?.amount?.value, currency) : "0",
      amountRefundedMinor: breakdown?.total_refunded_amount ? this.fromDecimal(breakdown.total_refunded_amount.value, currency) : "0",
      feeMinor: breakdown?.paypal_fee ? this.fromDecimal(breakdown.paypal_fee.value, String(breakdown.paypal_fee.currency_code).toUpperCase()) : undefined,
      settlementCurrency: breakdown?.receivable_amount?.currency_code
        ? String(breakdown.receivable_amount.currency_code).toUpperCase()
        : breakdown?.net_amount?.currency_code ? String(breakdown.net_amount.currency_code).toUpperCase() : null,
      settlementAmountMinor: breakdown?.receivable_amount
        ? this.fromDecimal(breakdown.receivable_amount.value, String(breakdown.receivable_amount.currency_code).toUpperCase())
        : breakdown?.net_amount ? this.fromDecimal(breakdown.net_amount.value, String(breakdown.net_amount.currency_code).toUpperCase()) : null,
      exchangeRate: breakdown?.exchange_rate?.value ? String(breakdown.exchange_rate.value) : null,
      requiresAction: !!approve && status !== "captured",
      nextAction: approve ? { kind: "redirect", url: String(approve.href) } : null,
      threeDsStatus: o?.payment_source?.card?.authentication_result?.three_d_secure?.authentication_status ?? null,
      paymentMethod: o?.payment_source?.card
        ? {
            externalPaymentMethodId: String(o.payment_source.card.last_digits ?? ""),
            type: "card",
            brand: o.payment_source.card.brand ?? null,
            lastFour: o.payment_source.card.last_digits ?? null,
            country: o.payment_source.card.country_code ?? null,
            raw: o.payment_source.card,
          }
        : o?.payment_source?.paypal
        ? { externalPaymentMethodId: String(o.payment_source.paypal.email_address ?? "paypal_wallet"), type: "wallet", wallet: "paypal", raw: o.payment_source.paypal }
        : null,
      providerRisk: null,
      failureCode: o?.details?.[0]?.issue ?? capture?.status_details?.reason ?? null,
      failureMessage: o?.details?.[0]?.description ?? null,
      createdAt: o?.create_time ?? null,
      raw: o,
    };
  }

  private toCaptureAsPayment(c: any, id: string): CanonicalPayment {
    const currency = String(c?.amount?.currency_code ?? "USD").toUpperCase();
    const breakdown = c?.seller_receivable_breakdown ?? null;
    return {
      externalPaymentId: String(c?.id ?? id),
      status: CAPTURE_STATUS[String(c?.status)] ?? (c?.status === "VOIDED" ? "cancelled" : c?.status === "CREATED" ? "authorized" : "pending"),
      externalStatus: String(c?.status ?? "unknown"),
      amountMinor: this.fromDecimal(c?.amount?.value, currency),
      currency,
      amountCapturedMinor: c?.status === "COMPLETED" ? this.fromDecimal(c?.amount?.value, currency) : "0",
      amountRefundedMinor: breakdown?.total_refunded_amount ? this.fromDecimal(breakdown.total_refunded_amount.value, currency) : "0",
      feeMinor: breakdown?.paypal_fee ? this.fromDecimal(breakdown.paypal_fee.value, currency) : undefined,
      settlementCurrency: breakdown?.net_amount?.currency_code ? String(breakdown.net_amount.currency_code).toUpperCase() : null,
      settlementAmountMinor: breakdown?.net_amount ? this.fromDecimal(breakdown.net_amount.value, String(breakdown.net_amount.currency_code).toUpperCase()) : null,
      exchangeRate: breakdown?.exchange_rate?.value ? String(breakdown.exchange_rate.value) : null,
      requiresAction: false,
      nextAction: null,
      failureCode: c?.status_details?.reason ?? null,
      failureMessage: null,
      createdAt: c?.create_time ?? null,
      raw: c,
    };
  }

  // ---------------- subscriptions ----------------
  async createSubscription(input: CreateSubscriptionInput, ctx: OperationContext): Promise<CanonicalSubscription> {
    if (input.items.length !== 1) {
      throw new PaymentError({ code: "invalid_request", message: "PayPal subscriptions accept exactly one plan reference" });
    }
    const res = await this.call<any>("POST", "/v1/billing/subscriptions", {
      plan_id: input.items[0].priceRef,
      quantity: String(input.items[0].quantity ?? 1),
      custom_id: ctx.operationId ?? undefined,
      application_context: { user_action: "SUBSCRIBE_NOW" },
    }, ctx);
    return this.toSubscription(res.body, input.currency);
  }

  async updateSubscription(input: UpdateSubscriptionInput, _ctx: OperationContext): Promise<CanonicalSubscription> {
    if (input.items?.length) {
      const res = await this.call<any>("POST", `/v1/billing/subscriptions/${encodeURIComponent(input.externalSubscriptionId)}/revise`, {
        plan_id: input.items[0].priceRef,
        quantity: String(input.items[0].quantity ?? 1),
      });
      return this.toSubscription(res.body, "USD");
    }
    const res = await this.call<any>("GET", `/v1/billing/subscriptions/${encodeURIComponent(input.externalSubscriptionId)}`);
    return this.toSubscription(res.body, "USD");
  }

  async cancelSubscription(id: string, _atPeriodEnd: boolean, _ctx: OperationContext): Promise<CanonicalSubscription> {
    // PayPal cancels at the end of the paid period by design.
    await this.call<any>("POST", `/v1/billing/subscriptions/${encodeURIComponent(id)}/cancel`, { reason: "Cancelled by customer request" });
    const res = await this.call<any>("GET", `/v1/billing/subscriptions/${encodeURIComponent(id)}`);
    return this.toSubscription(res.body, "USD");
  }

  private toSubscription(s: any, fallbackCurrency: string): CanonicalSubscription {
    return {
      externalSubscriptionId: String(s?.id),
      status: String(s?.status ?? "unknown"),
      currency: String(s?.billing_info?.last_payment?.amount?.currency_code ?? fallbackCurrency).toUpperCase(),
      currentPeriodStart: s?.billing_info?.last_payment?.time ?? s?.start_time ?? null,
      currentPeriodEnd: s?.billing_info?.next_billing_time ?? null,
      cancelAtPeriodEnd: String(s?.status) === "CANCELLED",
      items: [{ priceRef: String(s?.plan_id ?? ""), quantity: Number(s?.quantity ?? 1) }],
      raw: s,
    };
  }

  // ---------------- reads ----------------
  retrieveInvoice(_id: string): Promise<CanonicalInvoice> {
    throw unsupported("paypal", "retrieveInvoice");
  }

  async retrieveTransaction(id: string): Promise<CanonicalTransaction> {
    const res = await this.call<any>("GET", `/v2/payments/captures/${encodeURIComponent(id)}`);
    const c = res.body;
    const currency = String(c?.amount?.currency_code ?? "USD").toUpperCase();
    const b = c?.seller_receivable_breakdown ?? null;
    return {
      externalTransactionId: String(c?.id),
      kind: c?.status === "REFUNDED" ? "refund" : "capture",
      amountMinor: this.fromDecimal(c?.amount?.value, currency),
      currency,
      feeMinor: b?.paypal_fee ? this.fromDecimal(b.paypal_fee.value, currency) : "0",
      netMinor: b?.net_amount ? this.fromDecimal(b.net_amount.value, currency) : "0",
      settlementCurrency: b?.receivable_amount?.currency_code ? String(b.receivable_amount.currency_code).toUpperCase() : currency,
      settlementAmountMinor: b?.receivable_amount ? this.fromDecimal(b.receivable_amount.value, String(b.receivable_amount.currency_code).toUpperCase()) : null,
      exchangeRate: b?.exchange_rate?.value ? String(b.exchange_rate.value) : null,
      occurredAt: c?.create_time ?? new Date().toISOString(),
      settledAt: c?.update_time ?? null,
      raw: c,
    };
  }

  async listTransactions(range: { from: string; to: string; cursor?: string; limit?: number }) {
    const qs = new URLSearchParams({
      start_date: new Date(range.from).toISOString(),
      end_date: new Date(range.to).toISOString(),
      fields: "transaction_info",
      page_size: String(Math.min(range.limit ?? 100, 500)),
      page: range.cursor ?? "1",
    });
    const res = await this.call<any>("GET", `/v1/reporting/transactions?${qs}`);
    const details: any[] = res.body?.transaction_details ?? [];
    const transactions: CanonicalTransaction[] = details.map((d) => {
      const t = d.transaction_info ?? {};
      const currency = String(t.transaction_amount?.currency_code ?? "USD").toUpperCase();
      const gross = this.fromDecimal(t.transaction_amount?.value, currency);
      const fee = this.fromDecimal(t.fee_amount?.value ?? "0", currency);
      const isRefund = String(t.transaction_status) === "V" || gross.startsWith("-");
      return {
        externalTransactionId: String(t.transaction_id),
        kind: isRefund ? "refund" : "capture",
        amountMinor: gross.replace("-", ""),
        currency,
        feeMinor: fee.replace("-", ""),
        netMinor: (BigInt(gross) + BigInt(fee)).toString(),
        settlementCurrency: currency,
        settlementAmountMinor: (BigInt(gross) + BigInt(fee)).toString(),
        exchangeRate: null,
        occurredAt: t.transaction_initiation_date ?? new Date().toISOString(),
        settledAt: t.transaction_updated_date ?? null,
        raw: d,
      };
    });
    const page = Number(res.body?.page ?? 1);
    const total = Number(res.body?.total_pages ?? 1);
    return { transactions, nextCursor: page < total ? String(page + 1) : null };
  }

  async listSettlements(range: { from: string; to: string }): Promise<CanonicalSettlement[]> {
    const qs = new URLSearchParams({
      start_date: new Date(range.from).toISOString().slice(0, 10),
      end_date: new Date(range.to).toISOString().slice(0, 10),
    });
    try {
      const res = await this.call<any>("GET", `/v1/reporting/balances?as_of_time=${encodeURIComponent(new Date(range.to).toISOString())}&${qs}`);
      return (res.body?.balances ?? []).map((b: any) => {
        const currency = String(b.currency ?? "USD").toUpperCase();
        const total = this.fromDecimal(b.total_balance?.value ?? "0", currency);
        return {
          externalPayoutId: `paypal_balance_${currency}_${new Date(range.to).toISOString().slice(0, 10)}`,
          currency,
          grossMinor: total,
          feeMinor: "0",
          taxMinor: "0",
          refundMinor: "0",
          adjustmentMinor: "0",
          netMinor: total,
          status: "reported",
          settlementDate: new Date(range.to).toISOString().slice(0, 10),
          periodStart: range.from.slice(0, 10),
          periodEnd: range.to.slice(0, 10),
          transactionCount: 0,
          raw: b,
        };
      });
    } catch (err) {
      if (err instanceof PaymentError && (err.status === 403 || err.status === 404)) return [];
      throw err;
    }
  }

  async createCheckoutSession(input: CreatePaymentInput & { customerRef?: string | null }, ctx: OperationContext) {
    const payment = await this.order(input, ctx, "CAPTURE");
    const url = payment.nextAction?.url;
    if (!url) {
      throw new PaymentError({ code: "provider_rejected", message: "PayPal returned no approval link", status: 502 });
    }
    return { url, externalSessionId: payment.externalPaymentId, raw: payment.raw };
  }

  // ---------------- webhooks ----------------
  /**
   * PayPal signs webhooks with a certificate chain, so verification is
   * delegated to PayPal's own verify-webhook-signature endpoint. Failing
   * closed is mandatory: without a webhook id nothing is trusted.
   */
  async verifyWebhook(rawBody: string, headers: Headers, secrets: string[]): Promise<VerifiedWebhook> {
    const fail = (reason: string): VerifiedWebhook =>
      ({ valid: false, reason, externalEventId: null, eventType: null, eventTimestamp: null, payload: null });

    const webhookId = secrets.find(Boolean) ?? this.webhookId;
    if (!webhookId) return fail("webhook_id_not_configured");

    const transmissionId = headers.get("paypal-transmission-id");
    const transmissionTime = headers.get("paypal-transmission-time");
    const transmissionSig = headers.get("paypal-transmission-sig");
    const certUrl = headers.get("paypal-cert-url");
    const authAlgo = headers.get("paypal-auth-algo");
    if (!transmissionId || !transmissionTime || !transmissionSig || !certUrl || !authAlgo) {
      return fail("missing_signature_header");
    }
    // Only PayPal-owned certificate hosts are acceptable.
    try {
      const host = new URL(certUrl).hostname;
      if (!/(^|\.)paypal\.com$/.test(host)) return fail("untrusted_cert_url");
    } catch {
      return fail("invalid_cert_url");
    }
    const skew = Math.abs(Date.now() - new Date(transmissionTime).getTime());
    if (!Number.isFinite(skew) || skew > 300_000) return fail("timestamp_outside_tolerance");

    let payload: any;
    try { payload = JSON.parse(rawBody); } catch { return fail("invalid_json"); }

    const res = await this.call<any>("POST", "/v1/notifications/verify-webhook-signature", {
      auth_algo: authAlgo,
      cert_url: certUrl,
      transmission_id: transmissionId,
      transmission_sig: transmissionSig,
      transmission_time: transmissionTime,
      webhook_id: webhookId,
      webhook_event: payload,
    });
    if (String(res.body?.verification_status) !== "SUCCESS") return fail("signature_mismatch");

    return {
      valid: true,
      externalEventId: payload?.id ?? null,
      eventType: payload?.event_type ?? null,
      eventTimestamp: payload?.create_time ?? null,
      apiVersion: payload?.event_version ?? null,
      payload,
    };
  }

  normalizeEvent(eventType: string, payload: any): NormalizedEvent {
    const r = payload?.resource ?? {};
    const currency = String(r?.amount?.currency_code ?? r?.gross_amount?.currency_code ?? "USD").toUpperCase();
    const amt = (v: any) => (v ? this.fromDecimal(String(v), currency) : null);
    const base = {
      occurredAt: payload?.create_time ?? null,
      currency,
      data: { paypal_event: eventType, object_id: r?.id },
    };
    const orderId =
      r?.supplementary_data?.related_ids?.order_id ??
      (r?.links ?? []).find((l: any) => /checkout\/orders/.test(String(l.href)))?.href?.split("/").pop() ??
      null;

    switch (eventType) {
      case "CHECKOUT.ORDER.APPROVED":
        return { ...base, canonicalType: "PaymentCreated", externalPaymentId: r?.id, status: "pending",
                 amountMinor: amt(r?.purchase_units?.[0]?.amount?.value) };
      case "PAYMENT.AUTHORIZATION.CREATED":
        return { ...base, canonicalType: "PaymentAuthorized", externalPaymentId: orderId ?? r?.id, status: "authorized", amountMinor: amt(r?.amount?.value) };
      case "PAYMENT.AUTHORIZATION.VOIDED":
        return { ...base, canonicalType: "PaymentCancelled", externalPaymentId: orderId ?? r?.id, status: "cancelled", amountMinor: amt(r?.amount?.value) };
      case "PAYMENT.CAPTURE.COMPLETED":
        return { ...base, canonicalType: "PaymentCaptured", externalPaymentId: orderId ?? r?.id, status: "captured",
                 amountMinor: amt(r?.amount?.value), capturedMinor: amt(r?.amount?.value),
                 feeMinor: r?.seller_receivable_breakdown?.paypal_fee?.value ? amt(r.seller_receivable_breakdown.paypal_fee.value) : null };
      case "PAYMENT.CAPTURE.DENIED":
      case "PAYMENT.CAPTURE.DECLINED":
        return { ...base, canonicalType: "PaymentFailed", externalPaymentId: orderId ?? r?.id, status: "failed",
                 amountMinor: amt(r?.amount?.value), failureCode: r?.status_details?.reason ?? "capture_denied" };
      case "PAYMENT.CAPTURE.REFUNDED":
      case "PAYMENT.CAPTURE.REVERSED": {
        const refunded = r?.seller_payable_breakdown?.total_refunded_amount?.value ?? r?.amount?.value;
        return { ...base, canonicalType: "PaymentPartiallyRefunded", externalPaymentId: orderId ?? r?.id,
                 externalRefundId: r?.id, status: "partially_refunded",
                 amountMinor: amt(r?.amount?.value), refundedMinor: amt(refunded) };
      }
      case "CUSTOMER.DISPUTE.CREATED":
        return { ...base, canonicalType: "PaymentDisputed", externalPaymentId: r?.disputed_transactions?.[0]?.seller_transaction_id ?? null, status: "disputed" };
      case "CUSTOMER.DISPUTE.RESOLVED":
        return { ...base, canonicalType: "ChargebackReceived", externalPaymentId: r?.disputed_transactions?.[0]?.seller_transaction_id ?? null, status: "chargeback" };
      case "BILLING.SUBSCRIPTION.CREATED":
      case "BILLING.SUBSCRIPTION.ACTIVATED":
        return { ...base, canonicalType: "SubscriptionCreated", externalSubscriptionId: r?.id };
      case "BILLING.SUBSCRIPTION.UPDATED":
      case "BILLING.SUBSCRIPTION.SUSPENDED":
        return { ...base, canonicalType: "SubscriptionUpdated", externalSubscriptionId: r?.id };
      case "BILLING.SUBSCRIPTION.CANCELLED":
      case "BILLING.SUBSCRIPTION.EXPIRED":
        return { ...base, canonicalType: "SubscriptionCancelled", externalSubscriptionId: r?.id };
      case "PAYMENT.PAYOUTSBATCH.SUCCESS":
        return { ...base, canonicalType: "SettlementReceived", externalPayoutId: r?.batch_header?.payout_batch_id ?? r?.id };
      case "RISK.DISPUTE.CREATED":
ấ      return { ...base, canonicalType: "FraudReviewRequested", externalPaymentId: r?.id ?? null };
      default:
        return { ...base, canonicalType: "Unmapped" };
    }
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();
    try {
      await this.accessToken();
      return { healthy: true, latencyMs: Date.now() - started, checkedAt: new Date().toISOString() };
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

async function shortHash(input: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(d)).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}
