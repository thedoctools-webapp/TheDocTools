import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface UserAgentOptions { text: string }
export const DEFAULT_USER_AGENT_OPTIONS: UserAgentOptions = { text: "" };
export interface UserAgentDetails { browser: string; version: string; engine: string; system: string; device: string; notes: string[] }

/** Order matters: Edge, Opera and others also say "Chrome" and "Safari", and every Chrome says "Safari". */
const BROWSERS: ReadonlyArray<readonly [string, RegExp]> = [
  ["Microsoft Edge", /\bEdg(?:e|A|iOS)?\/([\d.]+)/],
  ["Opera", /\b(?:OPR|OPT)\/([\d.]+)/],
  ["Opera", /\bOpera\/([\d.]+)/],
  ["Samsung Internet", /\bSamsungBrowser\/([\d.]+)/],
  ["Vivaldi", /\bVivaldi\/([\d.]+)/],
  ["Yandex Browser", /\bYaBrowser\/([\d.]+)/],
  ["DuckDuckGo", /\b(?:DuckDuckGo|Ddg)\/([\d.]+)/],
  ["UC Browser", /\bUCBrowser\/([\d.]+)/],
  ["Firefox", /\bFxiOS\/([\d.]+)/],
  ["Chrome", /\bCriOS\/([\d.]+)/],
  ["Firefox", /\bFirefox\/([\d.]+)/],
  ["Internet Explorer", /\bMSIE ([\d.]+)/],
  ["Internet Explorer", /\bTrident\/.*\brv:([\d.]+)/],
  ["Headless Chrome (a browser run by a program)", /\bHeadlessChrome\/([\d.]+)/],
  ["Chrome", /\b(?:Chrome|Chromium)\/([\d.]+)/],
  ["Safari", /\bVersion\/([\d.]+).*\bSafari\//],
];
const TOOLS = /^(curl|Wget|PostmanRuntime|python-requests|python-httpx|axios|node-fetch|okhttp|Go-http-client|Java|Apache-HttpClient|libwww-perl|HTTPie|insomnia)\/?([\d.]*)/i;
const BOT = /\b([\w-]*(?:bot|crawler|spider)[\w-]*|Slurp|facebookexternalhit|GPTBot|ClaudeBot|Bytespider)(?:\/([\d.]+))?/i;

const WINDOWS: Record<string, string> = { "10.0": "Windows 10 or 11", "6.3": "Windows 8.1", "6.2": "Windows 8", "6.1": "Windows 7", "6.0": "Windows Vista", "5.1": "Windows XP" };

export function parseUserAgent(text: string): UserAgentDetails {
  const ua = text.trim();
  if (ua === "") throw new InvalidTextInput("Paste a user agent string first.");
  if (/[\r\n]/.test(ua)) throw new InvalidTextInput("Paste one user agent at a time: this text has several lines.");
  const notes: string[] = [];
  const bot = BOT.exec(ua), tool = TOOLS.exec(ua);
  const onIos = /\b(iPhone|iPad|iPod)\b/.test(ua);
  let browser = "Not recognized", version = "";
  if (bot) { browser = bot[1]; version = bot[2] ?? ""; }
  else if (tool) { browser = tool[1]; version = tool[2] ?? ""; }
  else for (const [name, pattern] of BROWSERS) { const match = pattern.exec(ua); if (match) { browser = name; version = match[1]; break; } }

  let engine = "Not recognized";
  if (/\bGecko\/\d/.test(ua) && /\bFirefox\//.test(ua)) engine = "Gecko";
  else if (/\bTrident\/|\bMSIE /.test(ua)) engine = "Trident";
  else if (/\bEdge\/\d/.test(ua)) engine = "EdgeHTML";
  else if (/\bPresto\//.test(ua)) engine = "Presto";
  else if (/\bAppleWebKit\//.test(ua)) engine = !onIos && /\b(Chrome|Chromium|HeadlessChrome)\/\d/.test(ua) ? "Blink" : "WebKit";

  let system = "Not recognized";
  const windows = /\bWindows NT ([\d.]+)/.exec(ua), android = /\bAndroid ?([\d.]*)/.exec(ua), ios = /\b(?:CPU (?:iPhone )?OS|iPhone OS) ([\d_]+)/.exec(ua), mac = /\bMac OS X ([\d_.]+)/.exec(ua);
  if (windows) {
    system = WINDOWS[windows[1]] ?? `Windows NT ${windows[1]}`;
    if (windows[1] === "10.0") notes.push("Windows 10 and Windows 11 both send \"Windows NT 10.0\", so they cannot be told apart from this text.");
  } else if (/\bWindows Phone\b/.test(ua)) system = "Windows Phone";
  else if (android) {
    system = android[1] ? `Android ${android[1]}` : "Android";
    if (android[1] === "10" && / K\)/.test(ua)) notes.push("Chrome on Android now always sends \"Android 10; K\", so the real Android version and phone model are hidden.");
  } else if (onIos && ios) system = `${/\biPad\b/.test(ua) ? "iPadOS" : "iOS"} ${ios[1].replace(/_/g, ".")}`;
  else if (onIos) system = "iOS";
  else if (/\bCrOS\b/.test(ua)) system = "ChromeOS";
  else if (mac) {
    system = `macOS ${mac[1].replace(/_/g, ".")}`;
    if (/^10[_.]15/.test(mac[1])) notes.push("Current browsers on a Mac always send 10.15.7, so the real macOS version may be newer. An iPad asking for desktop sites also sends this.");
  } else if (/\bMacintosh\b/.test(ua)) system = "macOS";
  else if (/\bLinux\b|\bX11\b/.test(ua)) system = "Linux";

  let device = "Desktop or laptop";
  if (bot) device = "Automated crawler";
  else if (tool) device = "Program or script, not a browser";
  else if (/\biPad\b|\bTablet\b/.test(ua) || (android && !/\bMobile\b/.test(ua))) device = "Tablet";
  else if (/\bMobi|\biPhone\b|\biPod\b|\bWindows Phone\b/.test(ua)) device = "Phone";
  else if (/\bSmart-?TV\b|\bSMART-TV\b|\bTizen\b|\bWeb0S\b|\bwebOS\b|\bAppleTV\b|\bCrKey\b/i.test(ua)) device = "TV";
  else if (system === "Not recognized") device = "Not recognized";

  if (onIos && !bot && !tool) notes.push("Browsers on iPhone and iPad have long had to use Apple's WebKit engine, whatever their name.");
  return { browser, version, engine: bot || tool ? "Not applicable" : engine, system, device, notes };
}

export function userAgentReport(text: string): string {
  const details = parseUserAgent(text);
  return [
    `Browser: ${details.browser}${details.version ? ` ${details.version}` : ""}`,
    `Engine: ${details.engine}`,
    `Operating system: ${details.system}`,
    `Device type: ${details.device}`,
    ...(details.notes.length ? ["", ...details.notes] : []),
    "",
    "A user agent is whatever the sender chooses to write: it can be changed or faked, so treat this as a description of the text, not proof of the device.",
  ].join("\n");
}

export function run(input: string, options: UserAgentOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(options?.text ?? input, userAgentReport, ctx, { working: "Reading user agent", done: "Result ready", failed: "User agent reading" });
}
