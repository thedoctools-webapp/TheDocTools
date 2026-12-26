export type AnalyticsProvider = "gsc" | "ga4" | "clarity" | "bing" | "pagespeed";
export type IntegrationState = "not_connected" | "configuration_required" | "verification_required" | "sync_pending" | "failed" | "connected";
export interface IntegrationEvidence {
  configured: boolean; accessVerified: boolean; verifiedAt?: string | null;
  lastSyncAt?: string | null; lastError?: string | null;
}
export function integrationState(evidence?: IntegrationEvidence): IntegrationState {
  if (!evidence?.configured) return "not_connected";
  if (evidence.lastError) return "failed";
  if (!evidence.accessVerified || !evidence.verifiedAt) return "verification_required";
  if (!Number.isFinite(Date.parse(evidence.verifiedAt))) return "configuration_required";
  if (!evidence.lastSyncAt || !Number.isFinite(Date.parse(evidence.lastSyncAt))) return "sync_pending";
  return "connected";
}
export const analyticsProviders: { id: AnalyticsProvider; name: string; needs: string; capabilities: string; limitation: string }[] = [
  { id: "gsc", name: "Google Search Console", needs: "Owner-approved Google connection and a verified site property", capabilities: "Search clicks, impressions, CTR, queries and pages from verified reports", limitation: "Account and property access are not configured. No indexing or performance data is available." },
  { id: "ga4", name: "Google Analytics 4", needs: "Measurement ID for collection; a separate approved Data API connection for reporting", capabilities: "Sessions, acquisition and engagement from authorized GA4 reports", limitation: "A reporting adapter is prepared but not connected or deployed. The browser connector sends events only; it cannot read reports. No GA4 script is enabled." },
  { id: "clarity", name: "Microsoft Clarity", needs: "Project configuration, explicit activation, consent and masking verification", capabilities: "Provider-owned recordings and heatmaps after privacy review", limitation: "No recording is enabled. Tool inputs, document results and administrative screens must be excluded." },
  { id: "bing", name: "Bing Webmaster Tools", needs: "Owner-approved Bing connection and exact verified site selection", capabilities: "Supported search and crawl reports from Bing", limitation: "Not connected. Available reports differ from Search Console." },
  { id: "pagespeed", name: "PageSpeed Insights", needs: "Manual lab audit configuration; a private API key and deployment review for future cached API checks", capabilities: "Separate desktop/mobile lab reports and field data when the provider has enough readings", limitation: "API audits and history are not implemented. Existing web-vitals measurements are a separate source." },
];