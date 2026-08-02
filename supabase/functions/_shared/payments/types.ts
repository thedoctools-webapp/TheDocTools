// Phase 8 | The Payment Abstraction Layer contract.
//
// Billing decides WHAT is owed. This layer decides HOW it is collected.
// Nothing in this file may reference a provider-specific concept. Every
// adapter (Stripe, Paddle, PayPal, and future providers) implements
// `PaymentProviderAdapter` exactly, so the billing domain never imports a
// provider SDK and never branches on provider identity.

export type ProviderKind = "stripe" | "paddle" | "paypal" | "manual";

export type PaymentEnvironment = "sandbox" | "live";

/** Canonical payment state machine. Provider states map INTO this. */
export type PaymentStatus =
  | "created"
  | "pending"
  | "requires_action"
  | "authorized"
  | "capturing"
  | "captured"
  | "failed"
  | "cancelled"
  | "partially_refunded"
  | "refunded"
  | "disputed"
  | "chargeback";

export type RefundStatus = "pending" | "succeeded" | "failed" | "cancelled";

export type CaptureMethod = "automatic" | "manual";

export type RiskLevel = "low" | "medium" | "high" | "critical";
export type RiskDecision = "approve" | "review" | "challenge" | "decline";

export interface MoneyInput {
  /** Integer minor units, as a string to survive JSON without float drift. */
  amountMinor: string;
  currency: string;
}

export interface CanonicalAddress {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface CustomerInput {
  email?: string;
  name?: string;
  country?: string;
  address?: CanonicalAddress;
  taxIds?: Array<{ type: string; value: string }>;
  metadata?: Record<string, string>;
}

export interface CanonicalCustomer {
  externalCustomerId: string;
  email?: string | null;
  name?: string | null
  ;
  country?: string | null;
  raw: unknown;
}

export interface CanonicalPaymentMethod {
  externalPaymentMethodId: string;
  type: string;
  brand?: string | null;
  lastFour?: string | null;
  expMonth?: number | null;
  expYear?: number | null;
  wallet?: string | null;
  bankName?: string | null;
  country?: string | null;
  fingerprint?: string | null;
  raw?: unknown;
}

export interface NextAction {
  kind: "redirect" | "three_ds" | "hosted_checkout" | "wallet_confirm" | "none";
  url?: string;
  clientSecret?: string;
  data?: Record<string, unknown>;
}

/** The provider's answer, already mapped into canonical shape. */
export interface CanonicalPayment {
  externalPaymentId: string;
  status: PaymentStatus;
  externalStatus: string;
  amountMinor: string;
  currency: string;
  amountAuthorizedMinor?: string;
  amountCapturedMinor?: string;
  amountRefundedMinor?: string;
  feeMinor?: string;
  taxMinor?: string;
  settlementCurrency?: string | null;
  settlementAmountMinor?: string | null;
  exchangeRate?: string | null;
  requiresAction: boolean;
  nextAction?: NextAction | null;
  threeDsStatus?: string | null;
  paymentMethod?: CanonicalPaymentMethod | null;
  providerRisk?: { score?: number | null; level?: string | null; raw?: unknown } | null;
  failureCode?: string | null;
  failureMessage?: string | null;
  createdAt?: string | null;
  raw: unknown;
}

export interface CanonicalRefund {
  externalRefundId: string;
  status: RefundStatus;
  amountMinor: string;
  currency: string;
  reason?: string | null;
  failureCode?: string | null;
  failureMessage?: string | null;
  raw: unknown;
}

export interface CanonicalSubscription {
  externalSubscriptionId: string;
  status: string;
  currency: string;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
  items: Array<{ priceRef: string; quantity: number }>;
  raw: unknown;
}

export interface CanonicalInvoice {
  externalInvoiceId: string;
  status: string;
  amountDueMinor: string;
  amountPaidMinor: string;
  currency: string;
  taxMinor?: string;
  hostedUrl?: string | null;
  pdfUrl?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  raw: unknown;
}

export interface CanonicalTransaction {
  externalTransactionId: string;
  kind: "authorization" | "capture" | "sale" | "refund" | "partial_refund" | "void"
      | "chargeback" | "chargeback_reversal" | "fee" | "payout" | "adjustment";
  amountMinor: string;
  currency: string;
  feeMinor?: string;
  taxMinor?: string;
  netMinor?: string;
  settlementCurrency?: string | null;
  settlementAmountMinor?: string | null;
  exchangeRate?: string | null;
  occurredAt: string;
  settledAt?: string | null;
  raw: unknown;
}

export interface CanonicalSettlement {
  externalPayoutId: string;
  currency: string;
  grossMinor: string;
  feeMinor: string;
  taxMinor: string;
  refundMinor: string;
  adjustmentMinor: string;
  netMinor: string;
  status: string;
  settlementDate?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  transactionCount: number;
  raw: unknown;
}

/** Every provider call carries an idempotency key supplied by the caller. */
export interface OperationContext {
  idempotencyKey: string;
  operationId?: string;
  orgId?: string | null;
  userId?: string | null;
  requestId?: string | null;
}

export interface CreatePaymentInput {
  amount: MoneyInput;
  customerRef?: string | null;
  paymentMethodRef?: string | null;
  captureMethod: CaptureMethod;
  description?: string;
  statementDescriptor?: string;
  returnUrl?: string;
  cancelUrl?: string;
  /** Provider-neutral catalogue reference resolved by the adapter. */
  priceRefs?: Array<{ priceRef: string; quantity: number }>;
  /** Off-session merchant-initiated transaction (recurring). */
  offSession?: boolean;
  requestThreeDs?: boolean;
  taxBehaviour?: "inclusive" | "exclusive" | "provider_managed";
  customerIp?: string | null;
  metadata?: Record<string, string>;
}

export interface RefundPaymentInput {
  externalPaymentId: string;
  amount?: MoneyInput;
  reason?: string;
  metadata?: Record<string, string>;
}

export interface CreateSubscriptionInput {
  customerRef: string;
  items: Array<{ priceRef: string; quantity: number }>;
  paymentMethodRef?: string | null;
  trialDays?: number;
  currency: string;
  prorate?: boolean;
  metadata?: Record<string, string>;
}

export interface UpdateSubscriptionInput {
  externalSubscriptionId: string;
  items?: Array<{ priceRef: string; quantity: number }>;
  cancelAtPeriodEnd?: boolean;
  prorate?: boolean;
  metadata?: Record<string, string>;
}

export interface ProviderHealth {
  healthy: boolean;
  latencyMs: number;
  checkedAt: string;
  detail?: string;
}

export interface VerifiedWebhook {
  valid: boolean;
  reason?: string;
  externalEventId: string | null;
  eventType: string | null;
  eventTimestamp: string | null;
  apiVersion?: string | null;
  payload: unknown;
}

/** Provider event mapped onto the platform's canonical event vocabulary. */
export type CanonicalEventType =
  | "PaymentCreated"
  | "PaymentAuthorized"
  | "PaymentCaptured"
  | "PaymentFailed"
  | "PaymentCancelled"
  | "PaymentRefunded"
  | "PaymentPartiallyRefunded"
  | "PaymentRequiresAction"
  | "PaymentDisputed"
  | "ChargebackReceived"
  | "SubscriptionCreated"
  | "SubscriptionUpdated"
  | "SubscriptionCancelled"
  | "InvoicePaid"
  | "InvoicePaymentFailed"
  | "SettlementReceived"
  | "FraudReviewRequested"
  | "Unmapped";

export interface NormalizedEvent {
  canonicalType: CanonicalEventType;
  externalPaymentId?: string | null;
  externalRefundId?: string | null;
  externalSubscriptionId?: string | null;
  externalInvoiceId?: string | null;
  externalPayoutId?: string | null;
  status?: PaymentStatus | null;
  amountMinor?: string | null;
  currency?: string | null;
  capturedMinor?: string | null;
  refundedMinor?: string | null;
  feeMinor?: string | null;
  taxMinor?: string | null;
  providerRisk?: { score?: number | null; level?: string | null } | null;
  failureCode?: string | null;
  failureMessage?: string | null;
  occurredAt?: string | null;
  data: Record<string, unknown>;
}

/**
 * The single interface every provider adapter implements.
 * Adding a provider means adding one file that satisfies this contract.
 * It must never mean editing the billing domain.
 */
export interface PaymentProviderAdapter {
  readonly kind: ProviderKind;
  readonly environment: PaymentEnvironment;
  readonly capabilities: {
    authorizeCapture: boolean;
    partialRefund: boolean;
    subscriptions: boolean;
    hostedCheckout: boolean;
    customerPortal: boolean;
    usageBilling: boolean;
    providerManagedTax: boolean;
    merchantOfRecord: boolean;
    threeDs: boolean;
  };

  // Customers
  createCustomer(input: CustomerInput, ctx: OperationContext): Promise<CanonicalCustomer>;
  updateCustomer(externalCustomerId: string, input: CustomerInput, ctx: OperationContext): Promise<CanonicalCustomer>;

  // Payments
  createPayment(input: CreatePaymentInput, ctx: OperationContext): Promise<CanonicalPayment>;
  authorizePayment(input: CreatePaymentInput, ctx: OperationContext): Promise<CanonicalPayment>;
  capturePayment(externalPaymentId: string, amount: MoneyInput | undefined, ctx: OperationContext): Promise<CanonicalPayment>;
  cancelPayment(externalPaymentId: string, reason: string | undefined, ctx: OperationContext): Promise<CanonicalPayment>;
  refundPayment(input: RefundPaymentInput, ctx: OperationContext): Promise<CanonicalRefund>;

  // Subscriptions
  createSubscription(input: CreateSubscriptionInput, ctx: OperationContext): Promise<CanonicalSubscription>;
  updateSubscription(input: UpdateSubscriptionInput, ctx: OperationContext): Promise<CanonicalSubscription>;
  cancelSubscription(externalSubscriptionId: string, atPeriodEnd: boolean, ctx: OperationContext): Promise<CanonicalSubscription>;

  // Reads
  retrievePayment(externalPaymentId: string): Promise<CanonicalPayment>;
  retrieveInvoice(externalInvoiceId: string): Promise<CanonicalInvoice>;
  retrieveTransaction(externalTransactionId: string): Promise<CanonicalTransaction>;
  listTransactions(range: { from: string; to: string; cursor?: string; limit?: number }):
    Promise<{ transactions: CanonicalTransaction[]; nextCursor?: string | null }>;
  listSettlements(range: { from: string; to: string }): Promise<CanonicalSettlement[]>;

  // Hosted surfaces (optional per provider; throw `unsupported_operation` if absent)
  createCheckoutSession?(input: CreatePaymentInput & { customerRef?: string | null }, ctx: OperationContext):
    Promise<{ url: string; externalSessionId: string; raw: unknown }>;
  createCustomerPortalSession?(externalCustomerId: string, returnUrl: string):
    Promise<{ url: string }>;
  reportUsage?(input: { subscriptionItemRef: string; quantity: number; timestamp?: string }, ctx: OperationContext):
    Promise<{ accepted: boolean; raw: unknown }>;

  // Webhooks
  verifyWebhook(rawBody: string, headers: Headers, secrets: string[]): Promise<VerifiedWebhook>;
  normalizeEvent(eventType: string, payload: unknown): NormalizedEvent;

  // Ops
  healthCheck(): Promise<ProviderHealth>;
}

export class PaymentError extends Error {
  readonly code: string;
  readonly status: number;
  readonly retryable: boolean;
  readonly providerCode?: string;
  readonly detail?: unknown;

  constructor(opts: {
    code: string;
    message: string;
    status?: number;
    retryable?: boolean;
    providerCode?: string;
    detail?: unknown;
  }) {
    super(opts.message);
    this.name = "PaymentError";
    this.code = opts.code;
    this.status = opts.status ?? 400;
    this.retryable = opts.retryable ?? false;
    this.providerCode = opts.providerCode;
    this.detail = opts.detail;
  }
}

export const unsupported = (kind: string, op: string) =>
  new PaymentError({
    code: "unsupported_operation",
    message: `${kind} does not support ${op}`,
    status: 501,
  });

export const notConfigured = (kind: string, secretName: string) =>
  new PaymentError({
    code: "provider_not_configured",
    message: `${kind} adapter is not configured: ${secretName} is missing. Add the credential before using this provider.`,
    status: 503,
  });
