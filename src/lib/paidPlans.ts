// One switch for every public mention of paid plans (pricing, checkout,
// billing, credit top-ups, upgrade prompts). All tools are free; the billing
// code stays in place but hidden until the owner approves a paid phase.
export const PAID_PLANS_VISIBLE = false;

/** Where hidden paid-plan pages send visitors. */
export const PAID_PLANS_FALLBACK = "/tools";

/** Where "talk to us" links go while the enterprise quote page is hidden. */
export const ENTERPRISE_CONTACT_PATH = PAID_PLANS_VISIBLE ? "/pricing/enterprise" : "/contact";
