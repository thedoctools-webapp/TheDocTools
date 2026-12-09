// @vitest-environment node
import { describe, expect, it } from "vitest";
import { dayOfYear, instantsForWallTime, isoWeek, zoneOffsetMinutes } from "./zoneTime";
import { convertCurrency, currencyDecimals } from "../currency-converter/engine";
import { convertTimeZone } from "../time-zone-converter/engine";
import { measurePage, pageWeightReport, readAttributes } from "../page-speed-estimator/engine";
import { convertUnits, getAllProductivityConfigs, unitNote } from "@/lib/productivityEngine";

describe("currency converter", () => {
  it("uses only the rate the user types", () => {
    expect(convertCurrency({ amount: 100, from: "usd", to: "eur", rate: 0.92 })).toContain("100.00 USD = 92.00 EUR\n\nRate used: 1 USD = 0.92 EUR\nReverse rate: 1 EUR = 1.0869565 USD");
    expect(convertCurrency({ amount: 250, from: "USD", to: "CHF", rate: 0.8815 }).startsWith("250.00 USD = 220.38 CHF")).toBe(true);
    expect(() => convertCurrency({ amount: 100, from: "USD", to: "EUR", rate: Number.NaN })).toThrow("does not fetch live rates");
    expect(() => convertCurrency({ amount: 100, from: "USD", to: "EUR", rate: 0 })).toThrow("Type the exchange rate");
  });
  it("rounds to the target currency's usual decimals", () => {
    expect(currencyDecimals("JPY")).toBe(0);
    expect(convertCurrency({ amount: 10, from: "USD", to: "JPY", rate: 149.56 }).startsWith("10.00 USD = 1496 JPY")).toBe(true);
    expect(convertCurrency({ amount: 1.005, from: "EUR", to: "USD", rate: 1 }).startsWith("1.01 EUR = 1.01 USD")).toBe(true);
  });
  it("rejects bad codes and amounts", () => {
    expect(() => convertCurrency({ amount: 1, from: "US", to: "EUR", rate: 1 })).toThrow("three letters");
    expect(() => convertCurrency({ amount: 1, from: "EUR", to: "eur", rate: 1 })).toThrow("different");
    expect(() => convertCurrency({ amount: -1, from: "USD", to: "EUR", rate: 1 })).toThrow("0 or more");
  });
});

describe("time zone converter", () => {
  it("applies daylight saving time for the date entered", () => {
    expect(zoneOffsetMinutes(new Date("2026-07-01T12:00:00Z"), "America/New_York")).toBe(-240);
    expect(zoneOffsetMinutes(new Date("2026-01-01T12:00:00Z"), "America/New_York")).toBe(-300);
    expect(convertTimeZone({ value: "2026-07-01 12:00", from: "America/New_York", to: "Europe/Paris" })).toBe("2026-07-01 12:00 Wednesday in America/New_York (UTC-04:00)\n= 2026-07-01 18:00 Wednesday in Europe/Paris (UTC+02:00)\nEurope/Paris is 6 hours ahead of America/New_York on this date.\nUTC: 2026-07-01T16:00:00Z");
    expect(convertTimeZone({ value: "2026-01-15 12:00", from: "America/New_York", to: "UTC" })).toContain("= 2026-01-15 17:00 Thursday in UTC (UTC+00:00)");
  });
  it("handles half-hour zones and a change of day", () => {
    expect(convertTimeZone({ value: "2026-12-09 22:00", from: "UTC", to: "Asia/Kolkata" })).toContain("= 2026-12-10 03:30 Thursday in Asia/Kolkata (UTC+05:30)\nAsia/Kolkata is 5 hours 30 minutes ahead of UTC");
  });
  it("says when a time is skipped or happens twice", () => {
    expect(instantsForWallTime({ year: 2026, month: 3, day: 8, hour: 2, minute: 30, second: 0 }, "America/New_York")).toHaveLength(0);
    expect(() => convertTimeZone({ value: "2026-03-08 02:30", from: "America/New_York", to: "UTC" })).toThrow("skip this time");
    const twice = convertTimeZone({ value: "2026-11-01 01:30", from: "America/New_York", to: "UTC" });
    expect(twice).toContain("happens twice");
    expect(twice).toContain("= 2026-11-01 05:30 Sunday in UTC");
    expect(twice).toContain("= 2026-11-01 06:30 Sunday in UTC");
  });
  it("rejects unknown zones and impossible dates", () => {
    expect(() => convertTimeZone({ value: "2026-12-09 14:30", from: "EST5", to: "UTC" })).toThrow("not a time zone");
    expect(() => convertTimeZone({ value: "2026-02-30 14:30", from: "UTC", to: "UTC" })).toThrow("does not exist");
    expect(() => convertTimeZone({ value: "tomorrow", from: "UTC", to: "UTC" })).toThrow("Write the date and time");
  });
});

describe("page weight checker", () => {
  const html = `<!doctype html><html><head><script src="a.js"></script><script src="b.js" defer></script><script type="module" src="c.js"></script><script type="application/ld+json">{"a":"<img>"}</script><link rel="stylesheet" href="s.css"><style>p{color:red}</style></head><body><img src="1.png"><img src="2.png" width="10" height="10" loading="lazy"><p style="color:red" title="a > b">Hi <!-- <img src=x> --></p><script>var s = "<img src='no.png'>";</script></body></html>`;
  it("counts what the page loads without counting text inside code or comments", () => {
    expect(measurePage(html)).toMatchObject({ externalScripts: 3, inlineScripts: 1, blockingScripts: 1, linkedStylesheets: 1, styleBlocks: 1, images: 2, imagesWithoutSize: 1, imagesNotLazy: 1, iframes: 0, inlineStyleAttributes: 1 });
    expect(readAttributes('<p style="color:red" title="a > b" hidden>').get("title")).toBe("a > b");
  });
  it("reports counts and never a loading time", () => {
    const report = pageWeightReport(html);
    expect(report).toContain("Scripts: 4 (3 linked, 1 inline)");
    expect(report).toContain("1 script in the head loads without async, defer");
    expect(report).not.toMatch(/TTFB|FCP|LCP|~\d/);
    expect(report).toContain("does not measure loading time");
    expect(() => pageWeightReport("just words")).toThrow("does not look like HTML");
  });
});

describe("unit converters", () => {
  it("use exact definitions", () => {
    expect(convertUnits(1, "lb", "g", { g: 1, lb: 453.59237 })).toBe("453.59237");
    const convert = (href: string, value: number, from: string, to: string) => String(getAllProductivityConfigs().find((c) => c.href === href)!.process({ value, from, to })).split("\n")[0];
    expect(convert("/weight-converter", 1, "lb", "g")).toBe("1 lb = 453.59237 g");
    expect(convert("/weight-converter", 16, "oz", "lb")).toBe("16 oz = 1 lb");
    expect(convert("/speed-converter", 36, "km/h", "m/s")).toBe("36 km/h = 10 m/s");
    expect(convert("/area-converter", 1, "acre", "ft²")).toBe("1 acre = 43,560 ft²");
    expect(convert("/data-storage-converter", 1, "GB", "MB")).toBe("1 GB = 1,000 MB");
    expect(convert("/data-storage-converter", 1, "GiB", "MiB")).toBe("1 GiB = 1,024 MiB");
  });
  it("print the assumption behind an ambiguous unit", () => {
    expect(unitNote("year", "day")).toContain("365 days");
    expect(unitNote("ton", "kg")).toContain("US short ton");
    expect(unitNote("GB", "MB")).toContain("thousands");
    expect(unitNote("m", "ft")).toBe("");
  });
  it("no longer ships exchange rates", () => {
    expect(getAllProductivityConfigs().some((c) => c.href === "/currency-converter" || c.href === "/time-zone-converter")).toBe(false);
  });
});

describe("calendar numbers on the Unix Time page", () => {
  it("gives the day of the year and the ISO week", () => {
    expect([dayOfYear(2026, 1, 1), dayOfYear(2026, 12, 9), dayOfYear(2024, 12, 31), dayOfYear(2026, 3, 29)]).toEqual([1, 343, 366, 88]);
    expect([isoWeek(2026, 12, 9), isoWeek(2027, 1, 1), isoWeek(2024, 12, 30), isoWeek(2026, 1, 1)]).toEqual([50, 53, 1, 1]);
  });
});
