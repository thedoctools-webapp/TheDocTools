import { readBingPerformance, readGa4Performance, readGscPerformance, type ProviderReader } from "./analytics-providers.ts";
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
Deno.test("GSC asks for selection when multiple verified properties cover the site and makes no metric call", async () => {
  const calls: string[] = [];
  const reader: ProviderReader = async (_, path) => { calls.push(path); return json({ siteEntry: [{ siteUrl: "sc-domain:lovable.app", permissionLevel: "siteOwner" }, { siteUrl: "https://thedoctools.lovable.app/", permissionLevel: "siteOwner" }] }); };
  const result = await readGscPerformance(reader, "2026-12-01", "2026-12-26");
  if (result.status !== "selection_required" || calls.length !== 1) throw new Error("Multiple properties must not be selected silently");
});
Deno.test("GSC revalidates the exact property choice and reports empty data honestly", async () => {
  const reader: ProviderReader = async (_, path) => path.endsWith("/sites") ? json({ siteEntry: [{ siteUrl: "https://thedoctools.lovable.app/", permissionLevel: "siteOwner" }] }) : json({});
  const result = await readGscPerformance(reader, "2026-12-01", "2026-12-26", "https://thedoctools.lovable.app/");
  if (result.status !== "ok" || result.rows.length !== 0) throw new Error("Empty provider reports must stay empty");
  let refused = false;
  try { await readGscPerformance(reader, "2026-12-01", "2026-12-26", "https://evil.example/"); } catch { refused = true; }
  if (!refused) throw new Error("A caller cannot choose an unlisted property");
});
Deno.test("GSC stops on a provider 403 instead of retrying or selecting another account", async () => {
  let calls = 0;
  const reader: ProviderReader = async () => { calls++; return json({ error: "permission denied" }, 403); };
  let message = "";
  try { await readGscPerformance(reader, "2026-12-01", "2026-12-26"); } catch (e) { message = (e as Error).message; }
  if (calls !== 1 || !message.includes("403")) throw new Error("Permanent access failures must stop the batch");
});
Deno.test("Bing uses only an exact verified property from GetUserSites", async () => {
  const paths: string[] = [];
  const reader: ProviderReader = async (_, path) => { paths.push(path); return path === "/GetUserSites" ? json({ d: [{ Url: "https://unrelated.example/", IsVerified: true }, { Url: "https://thedoctools.lovable.app/", IsVerified: true }] }) : json({ d: [] }); };
  const result = await readBingPerformance(reader);
  if (result.status !== "ok" || !paths[1].includes(encodeURIComponent("https://thedoctools.lovable.app/"))) throw new Error("Bing must use the verified site verbatim");
});

Deno.test("GA4 reporting uses the numeric property and returns only actual provider rows", async () => {
  let path = "";
  const result = await readGa4Performance(async (p) => { path = p; return json({ dimensionHeaders: [{ name: "date" }], metricHeaders: [{ name: "sessions" }], rows: [{ dimensionValues: [{ value: "20261201" }], metricValues: [{ value: "7" }] }] }); }, "12345", "2026-12-01", "2026-12-26");
  if (path !== "/v1beta/properties/12345:runReport" || result.rows[0].metricValues[0].value !== "7") throw new Error("GA4 report must preserve the actual provider result");
});
Deno.test("provider reports reject nonexistent dates and stop on quota failures", async () => {
  let calls = 0;
  const callCount = () => calls;
  const reader: ProviderReader = async () => { calls++; return json({ error: "quota" }, 429); };
  let failed = false;
  try { await readGscPerformance(reader, "2026-02-31", "2026-03-01"); } catch { failed = true; }
  if (!failed || calls !== 0) throw new Error("Invalid dates must not make a provider request");
  try { await readGscPerformance(reader, "2026-12-01", "2026-12-26"); } catch { /* expected */ }
  if (callCount() !== 1) throw new Error("Quota failures must stop rather than spin or retry");
});