// @vitest-environment node
import { describe, expect, it } from "vitest";
import { convertReport, convertValue, formatAmount, readNumber } from "./unitConvert";
import { lookUpHttpStatus } from "../http-status-lookup/engine";
import { findMimeType } from "../mime-type-finder/engine";
import { parseUserAgent, userAgentReport } from "../user-agent-parser/engine";
import { compressIpv6, expandIpv6, inspectIp, parseIpv6 } from "../ip-address-inspector/engine";

const first = (text: string) => text.split("\n")[0];
const convert = (kind: Parameters<typeof convertReport>[0]["kind"], value: string, from: string, to: string) => first(convertReport({ kind, value, from, to }));

describe("unit converters", () => {
  it("use exact definitions", () => {
    expect(convert("weight", "1", "lb", "g")).toBe("1 lb = 453.59237 g");
    expect(convert("weight", "16", "oz", "lb")).toBe("16 oz = 1 lb");
    expect(convert("weight", "1", "long ton", "lb")).toBe("1 long ton = 2,240 lb");
    expect(convert("weight", "1", "st", "lb")).toBe("1 st = 14 lb");
    expect(convert("speed", "36", "km/h", "m/s")).toBe("36 km/h = 10 m/s");
    expect(convert("area", "1", "acre", "ft²")).toBe("1 acre = 43,560 ft²");
    expect(convert("area", "1", "mi²", "acre")).toBe("1 mi² = 640 acre");
    expect(convert("length", "1", "mi", "ft")).toBe("1 mi = 5,280 ft");
    expect(convert("length", "0.1", "m", "cm")).toBe("0.1 m = 10 cm");
    expect(convert("data", "1", "GB", "MB")).toBe("1 GB = 1,000 MB");
    expect(convert("data", "1", "GiB", "MiB")).toBe("1 GiB = 1,024 MiB");
    expect(convert("data", "1", "B", "bit")).toBe("1 B = 8 bit");
    expect(convert("time", "1.5", "hr", "min")).toBe("1.5 hr = 90 min");
  });
  it("converts temperature and refuses values below absolute zero", () => {
    expect(convert("temperature", "100", "°C", "°F")).toBe("100 °C = 212 °F");
    expect(convert("temperature", "-40", "°F", "°C")).toBe("-40 °F = -40 °C");
    expect(convert("temperature", "0", "K", "°C")).toBe("0 K = -273.15 °C");
    expect(convert("temperature", "300", "K", "°C")).toBe("300 K = 26.85 °C");
    expect(convert("temperature", "98.6", "°F", "°C")).toBe("98.6 °F = 37 °C");
    expect(() => convertReport({ kind: "temperature", value: "-300", from: "°C", to: "K" })).toThrow("below absolute zero");
    expect(() => convertReport({ kind: "temperature", value: "-1", from: "K", to: "°C" })).toThrow("below absolute zero");
  });
  it("reads the value as typed and never guesses what a comma means", () => {
    expect(readNumber("1,000.5")).toBe(1000.5);
    expect(readNumber(" 2e3 ")).toBe(2000);
    expect(() => readNumber("1,5")).toThrow("Use a point for decimals");
    expect(() => readNumber("12abc")).toThrow("is not a number");
    expect(() => readNumber("")).toThrow("Type a value");
    expect(() => convertReport({ kind: "length", value: "1", from: "kg", to: "m" })).toThrow("is not a length unit");
  });
  it("prints the assumption behind an ambiguous unit and lists the other units", () => {
    expect(convertReport({ kind: "time", value: "1", from: "year", to: "day" })).toContain("A year is counted as 365 days.");
    expect(convertReport({ kind: "weight", value: "1", from: "ton", to: "kg" })).toContain("US short ton");
    expect(convertReport({ kind: "data", value: "1", from: "GB", to: "MB" })).toContain("count in thousands");
    expect(convertReport({ kind: "length", value: "1", from: "m", to: "ft" })).not.toContain("counted as");
    expect(convertReport({ kind: "length", value: "1", from: "km", to: "mi" })).toContain("  1,000 m (meters)");
    expect(convertValue("length", 1, "in", "mm")).toBeCloseTo(25.4, 12);
    expect(formatAmount(1e-12)).toBe("1e-12");
    expect(formatAmount(-0)).toBe("0");
  });
});

describe("HTTP status lookup", () => {
  it("knows the whole registry with today's names", () => {
    expect(lookUpHttpStatus("404")).toBe("404 Not Found\nClass: 4xx Client error\nMeaning: Nothing was found at this address, or the server will not say it exists.");
    expect(first(lookUpHttpStatus("413"))).toBe("413 Content Too Large");
    expect(first(lookUpHttpStatus("422"))).toBe("422 Unprocessable Content");
    expect(first(lookUpHttpStatus("103"))).toBe("103 Early Hints");
    expect(first(lookUpHttpStatus("451"))).toBe("451 Unavailable For Legal Reasons");
    expect(first(lookUpHttpStatus(""))).toBe("All 63 registered HTTP status codes:");
  });
  it("is honest about codes that are not registered", () => {
    expect(lookUpHttpStatus("418")).toContain("not a real status");
    expect(lookUpHttpStatus("499")).toContain("499 is not a registered HTTP status code.\nClass: 4xx Client error");
    expect(() => lookUpHttpStatus("999")).toThrow("three digits from 100 to 599");
    expect(() => lookUpHttpStatus("40")).toThrow("three digits");
  });
  it("searches by class and by word", () => {
    expect(first(lookUpHttpStatus("3xx"))).toBe("Class: 3xx Redirection");
    expect(lookUpHttpStatus("gateway")).toContain("502 Bad Gateway");
    expect(lookUpHttpStatus("gateway")).toContain("504 Gateway Timeout");
    expect(() => lookUpHttpStatus("zebra")).toThrow("No status code mentions");
  });
});

describe("MIME type finder", () => {
  it("finds a type from an extension or a file name", () => {
    expect(findMimeType(".PNG")).toBe(".png = image/png");
    expect(findMimeType("report.final.pdf")).toBe(".pdf = application/pdf");
    expect(findMimeType("C:\\files\\a.tar.gz")).toBe(".gz = application/gzip");
    expect(first(findMimeType("js"))).toBe(".js = text/javascript");
  });
  it("finds extensions from a type", () => {
    expect(findMimeType("image/jpeg")).toBe("image/jpeg\nFile extensions: .jpg, .jpeg");
    expect(findMimeType("text/html; charset=utf-8")).toBe("text/html\nFile extensions: .html, .htm");
    expect(first(findMimeType("font/*"))).toBe("4 extensions use a font type:");
  });
  it("never invents a type", () => {
    expect(findMimeType("tsx")).toContain(".tsx has no media type of its own.");
    expect(findMimeType("ts")).toContain("TypeScript files also end in .ts and have no registered type.");
    expect(() => findMimeType("qqq")).toThrow("not in this tool's list");
    expect(() => findMimeType("text/typescript")).toThrow("not in this tool's list");
    expect(() => findMimeType("a b?")).toThrow("not a file extension");
  });
});

describe("user agent parser", () => {
  const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  it("does not mistake Edge, Opera or Chrome for another browser", () => {
    expect(parseUserAgent(chrome)).toMatchObject({ browser: "Chrome", version: "131.0.0.0", engine: "Blink", system: "Windows 10 or 11", device: "Desktop or laptop" });
    expect(parseUserAgent(`${chrome} Edg/131.0.2903.86`)).toMatchObject({ browser: "Microsoft Edge", version: "131.0.2903.86", engine: "Blink" });
    expect(parseUserAgent(`${chrome} OPR/115.0.0.0`)).toMatchObject({ browser: "Opera", version: "115.0.0.0" });
    expect(parseUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15")).toMatchObject({ browser: "Safari", version: "18.1", engine: "WebKit", system: "macOS 10.15.7" });
    expect(parseUserAgent("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0")).toMatchObject({ browser: "Firefox", version: "133.0", engine: "Gecko", system: "Linux" });
  });
  it("reads phones, tablets, crawlers and scripts", () => {
    expect(parseUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1")).toMatchObject({ browser: "Chrome", engine: "WebKit", system: "iOS 18.1", device: "Phone" });
    expect(parseUserAgent("Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")).toMatchObject({ browser: "Safari", system: "iPadOS 17.5", device: "Tablet" });
    expect(parseUserAgent("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")).toMatchObject({ browser: "Chrome", system: "Android 10", device: "Phone" });
    expect(parseUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toMatchObject({ browser: "Googlebot", version: "2.1", device: "Automated crawler" });
    expect(parseUserAgent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36")).toMatchObject({ browser: "Headless Chrome (a browser run by a program)", version: "131.0.0.0", engine: "Blink", system: "Linux" });
    expect(parseUserAgent("curl/8.5.0")).toMatchObject({ browser: "curl", version: "8.5.0", device: "Program or script, not a browser" });
    expect(parseUserAgent("hello there")).toMatchObject({ browser: "Not recognized", system: "Not recognized", device: "Not recognized" });
  });
  it("says what the text cannot show", () => {
    expect(userAgentReport(chrome)).toContain("cannot be told apart");
    expect(userAgentReport(chrome)).toContain("can be changed or faked");
    expect(() => userAgentReport("")).toThrow("Paste a user agent");
  });
});

describe("IP address inspector", () => {
  it("names special IPv4 ranges and works out a network", () => {
    const report = inspectIp("192.168.1.10/24");
    expect(report).toContain("Kind: Private network (192.168.0.0/16)");
    expect(report).toContain("Decimal: 3232235786\nHex: 0xC0A8010A\nBinary: 11000000.10101000.00000001.00001010");
    expect(report).toContain("Network: 192.168.1.0/24\nSubnet mask: 255.255.255.0\nAddresses in the network: 256\nBroadcast address: 192.168.1.255\nUsable host range: 192.168.1.1 to 192.168.1.254 (254 hosts)");
    expect(inspectIp("8.8.8.8")).toContain("Kind: Public (globally routable)");
    expect(inspectIp("100.64.1.1")).toContain("carrier-grade NAT");
    expect(inspectIp("203.0.113.9")).toContain("TEST-NET-3");
    expect(inspectIp("172.32.0.1")).toContain("Public");
    expect(inspectIp("255.255.255.255")).toContain("Limited broadcast");
    expect(inspectIp("10.0.0.0/31")).toContain("point-to-point");
    expect(inspectIp("200.1.2.3/0")).toContain("Addresses in the network: 4,294,967,296");
  });
  it("rejects what is not an IPv4 address", () => {
    expect(() => inspectIp("256.1.1.1")).toThrow("too large");
    expect(() => inspectIp("1.2.3")).toThrow("four numbers");
    expect(() => inspectIp("010.1.1.1")).toThrow("octal");
    expect(() => inspectIp("1.2.3.4/33")).toThrow("prefix length");
  });
  it("reads, expands and shortens IPv6", () => {
    expect(expandIpv6(parseIpv6("2001:db8::1"))).toBe("2001:0db8:0000:0000:0000:0000:0000:0001");
    expect(compressIpv6(parseIpv6("2001:0DB8:0000:0000:0001:0000:0000:0001"))).toBe("2001:db8::1:0:0:1");
    expect(compressIpv6(parseIpv6("2001:db8:0:1:1:1:1:1"))).toBe("2001:db8:0:1:1:1:1:1");
    expect(compressIpv6(parseIpv6("::"))).toBe("::");
    expect(compressIpv6(parseIpv6("1::"))).toBe("1::");
    expect(inspectIp("::1")).toContain("Kind: Loopback (this device)");
    expect(inspectIp("fe80::1")).toContain("Link-local");
    expect(inspectIp("fd12:3456::1")).toContain("Unique local");
    expect(inspectIp("2606:4700:4700::1111")).toContain("Global unicast");
    expect(inspectIp("::ffff:192.0.2.1")).toContain("Kind: IPv4-mapped address (::ffff:0:0/96)\nFull form: 0000:0000:0000:0000:0000:ffff:c000:0201");
    expect(inspectIp("::ffff:192.0.2.1")).toContain("IPv4 address inside: 192.0.2.1");
    expect(inspectIp("2001:db8:abcd:12::5/48")).toContain("Network: 2001:db8:abcd::/48\nFirst address: 2001:db8:abcd::\nLast address: 2001:db8:abcd:ffff:ffff:ffff:ffff:ffff\nAddresses in the network: 1,208,925,819,614,629,174,706,176");
  });
  it("rejects what is not an IPv6 address", () => {
    expect(() => inspectIp(":::::")).toThrow("is not an IPv6 address");
    expect(() => inspectIp("1::2::3")).toThrow("only once");
    expect(() => inspectIp("1:2:3:4:5:6:7")).toThrow("7 groups");
    expect(() => inspectIp("1:2:3:4:5:6:7:8:9")).toThrow("9 groups");
    expect(() => inspectIp("12345::1")).toThrow("hex digits");
    expect(() => inspectIp("fe80::1%eth0")).toThrow("zone");
    expect(() => inspectIp("")).toThrow("Type an IP address");
  });
});
