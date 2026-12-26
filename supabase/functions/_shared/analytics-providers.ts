// Prepared adapters only. The future caller must verify admin permission/AAL2
// before supplying a server-side gateway reader. No credentials or deployment here.
export type ProviderReader = (provider: "google_search_console" | "bing_webmaster_tools", path: string, body?: Record<string, unknown>) => Promise<Response>;
export type PropertyResolution = { status: "selected"; siteUrl: string } | { status: "selection_required"; candidates: string[] };
const TARGET = "https://thedoctools.lovable.app/";

async function readJson(reader: ProviderReader, provider: "google_search_console" | "bing_webmaster_tools", path: string, body?: Record<string, unknown>): Promise<any> {
  const response = await reader(provider, path, body);
  if (!response.ok) {
    const details = await response.text();
    const error = new Error(`Provider request failed [${response.status}]: ${details}`) as Error & { status: number; retryAfter: string | null };
    error.status = response.status; error.retryAfter = response.headers.get("Retry-After");
    throw error;
  }
  return response.json();
}
function covers(siteUrl: string, target: string): boolean {
  const url = new URL(target);
  if (siteUrl.startsWith("sc-domain:")) { const domain = siteUrl.slice(10).toLowerCase(); return url.hostname === domain || url.hostname.endsWith(`.${domain}`); }
  try { const site = new URL(siteUrl); return site.origin === url.origin && url.href.startsWith(site.href); } catch { return false; }
}
function select(candidates: string[], choice?: string): PropertyResolution {
  const unique = [...new Set(candidates)];
  if (choice) { if (!unique.includes(choice)) throw new Error("Selected property is not currently verified for this site"); return { status: "selected", siteUrl: choice }; }
  if (!unique.length) throw new Error("No verified property covers this site");
  return unique.length === 1 ? { status: "selected", siteUrl: unique[0] } : { status: "selection_required", candidates: unique };
}
export async function resolveGscProperty(reader: ProviderReader, choice?: string): Promise<PropertyResolution> {
  const data = await readJson(reader, "google_search_console", "/webmasters/v3/sites");
  return select((data.siteEntry ?? []).filter((s: any) => s.permissionLevel !== "siteUnverifiedUser" && typeof s.siteUrl === "string" && covers(s.siteUrl, TARGET)).map((s: any) => s.siteUrl), choice);
}
function validateDates(startDate: string, endDate: string) {
  const start = Date.parse(startDate), end = Date.parse(endDate);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || !Number.isFinite(start) || !Number.isFinite(end) || new Date(start).toISOString().slice(0, 10) !== startDate || new Date(end).toISOString().slice(0, 10) !== endDate || end < start || end - start > 366 * 86400000) throw new Error("Use a valid reporting range of at most 366 days");
}
export async function readGscPerformance(reader: ProviderReader, startDate: string, endDate: string, choice?: string) {
  validateDates(startDate, endDate);
  const property = await resolveGscProperty(reader, choice);
  if (property.status !== "selected") return property;
  const data = await readJson(reader, "google_search_console", `/webmasters/v3/sites/${encodeURIComponent(property.siteUrl)}/searchAnalytics/query`, { startDate, endDate, dimensions: ["date"], rowLimit: 1000 });
  return { status: "ok", siteUrl: property.siteUrl, source: "Google Search Console", rows: data.rows ?? [], refreshedAt: new Date().toISOString() };
}
export async function readBingPerformance(reader: ProviderReader, choice?: string) {
  const sites = await readJson(reader, "bing_webmaster_tools", "/GetUserSites");
  const property = select((sites.d ?? []).filter((s: any) => s.IsVerified === true && typeof s.Url === "string" && covers(s.Url, TARGET)).map((s: any) => s.Url), choice);
  if (property.status !== "selected") return property;
  const data = await readJson(reader, "bing_webmaster_tools", `/GetRankAndTrafficStats?siteUrl=${encodeURIComponent(property.siteUrl)}`);
  return { status: "ok", siteUrl: property.siteUrl, source: "Bing Webmaster Tools", rows: data.d ?? [], refreshedAt: new Date().toISOString() };
}

/** Official Data API adapter. `reader` must be an approved server-side connection,
 * not the send-only browser Measurement ID connector. */
export async function readGa4Performance(reader: (path: string, body: Record<string, unknown>) => Promise<Response>, propertyId: string, startDate: string, endDate: string) {
  validateDates(startDate, endDate);
  if (!/^[1-9]\d{0,15}$/.test(propertyId)) throw new Error("A configured GA4 numeric property ID is required");
  const response = await reader(`/v1beta/properties/${propertyId}:runReport`, {
    dateRanges: [{ startDate, endDate }], dimensions: [{ name: "date" }],
    metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }, { name: "engagedSessions" }],
    limit: "1000", orderBys: [{ dimension: { dimensionName: "date" } }],
  });
  if (!response.ok) throw new Error(`GA4 reporting failed [${response.status}]: ${await response.text()}`);
  const data = await response.json();
  if (!data || typeof data !== "object" || (data.rows !== undefined && !Array.isArray(data.rows))) throw new Error("Invalid GA4 report response");
  return { status: "ok", source: "Google Analytics 4 Data API", propertyId, startDate, endDate,
    rows: data.rows ?? [], dimensionHeaders: data.dimensionHeaders ?? [], metricHeaders: data.metricHeaders ?? [],
    refreshedAt: new Date().toISOString() };
}