import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { countGraphemes } from "../shared/textStats";

export interface SerpOptions { title: string; url: string; description: string }
export const DEFAULT_SERP_OPTIONS: SerpOptions = { title: "", url: "", description: "" };

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** The address as a search result shows it: the site, then each folder of the path. The query string is not shown. */
export function displayAddress(address: string): string {
  const typed = address.trim();
  if (typed === "") throw new InvalidTextInput("Type the page address, for example https://example.com/about.");
  let url: URL;
  try { url = new URL(typed); } catch { throw new InvalidTextInput("That is not a full web address. Start it with https:// or http://."); }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new InvalidTextInput("The address must start with https:// or http://.");
  const parts = url.pathname.split("/").filter(Boolean).map((part) => { try { return decodeURIComponent(part); } catch { return part; } });
  return [`${url.protocol}//${url.host}`, ...parts].join(" › ");
}

export function serpReport(options: SerpOptions): string {
  const title = oneLine(options.title);
  const description = oneLine(options.description);
  if (title === "") throw new InvalidTextInput("Type the page title first.");
  const address = displayAddress(options.url);
  const lines = [
    `Title: ${title}`,
    `Title length: ${countGraphemes(title)} characters`,
    `Address shown: ${address}`,
    `Description: ${description || "(none)"}`,
    `Description length: ${countGraphemes(description)} characters`,
    "",
    "Notes:",
  ];
  if (description === "") lines.push("- With no description, the search engine picks text from the page itself.");
  lines.push("- Search engines cut titles and descriptions by their width on screen and may rewrite them, so this is a guide, not a guarantee.");
  return lines.join("\n");
}

export function run(_input: string, options: SerpOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => serpReport({ ...DEFAULT_SERP_OPTIONS, ...options }), ctx, { working: "Building preview", done: "Preview ready", failed: "Building the preview" });
}
