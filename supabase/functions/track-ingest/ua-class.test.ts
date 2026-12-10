import { deviceFromUa } from "./ua-class.ts";

const same = (got: unknown, want: unknown, what: string) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
};
const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

Deno.test("browsers that also say Chrome or Safari are not counted as them", () => {
  same(deviceFromUa(chrome), { device: "desktop", browser: "chrome", os: "windows" }, "Chrome");
  same(deviceFromUa(`${chrome} Edg/131.0`).browser, "edge", "Edge");
  same(deviceFromUa(`${chrome} OPR/115.0`).browser, "other", "Opera");
  same(deviceFromUa("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36").browser, "other", "Samsung Internet");
  same(deviceFromUa("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15"), { device: "desktop", browser: "safari", os: "macos" }, "Safari");
  same(deviceFromUa("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0"), { device: "desktop", browser: "firefox", os: "linux" }, "Firefox");
});

Deno.test("iPhone and iPad visits are iOS, and an iPad is a tablet", () => {
  same(deviceFromUa("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1"), { device: "mobile", browser: "chrome", os: "ios" }, "Chrome on iPhone");
  same(deviceFromUa("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15").browser, "firefox", "Firefox on iPhone");
  same(deviceFromUa("Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"), { device: "tablet", browser: "safari", os: "ios" }, "iPad");
});

Deno.test("Android phones and tablets are told apart", () => {
  same(deviceFromUa("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"), { device: "mobile", browser: "chrome", os: "android" }, "Android phone");
  same(deviceFromUa("Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36").device, "tablet", "Android tablet");
  same(deviceFromUa(""), { device: "desktop", browser: "other", os: "other" }, "empty");
});
