// @vitest-environment node
import { describe, expect, it } from "vitest";
import { listWords, splitSentences } from "./textStats";
import { generateLorem, LOREM_WORDS } from "../lorem-ipsum-generator/engine";
import { formatLog, parseLog } from "../log-file-formatter/engine";
import { cronReport, nextRuns, parseCron } from "../cron-expression-parser/engine";
import { convertCssValue, cssUnitReport } from "../css-unit-converter/engine";
import { dateToTimestamp, timestampToDate } from "../timestamp-converter/engine";

describe("lorem ipsum generator", () => {
  it("writes exactly the number of words asked for, as the Word Counter counts them", () => {
    for (const count of [1, 3, 5, 50, 137, 2000]) expect(listWords(generateLorem({ unit: "words", count, startWithLorem: true })).length).toBe(count);
  });
  it("writes the number of sentences and paragraphs asked for", () => {
    expect(splitSentences(generateLorem({ unit: "sentences", count: 7, startWithLorem: false }))).toHaveLength(7);
    expect(generateLorem({ unit: "paragraphs", count: 4, startWithLorem: true }).split("\n\n")).toHaveLength(4);
  });
  it("starts with the classic opening only when asked and uses only filler words", () => {
    expect(generateLorem({ unit: "paragraphs", count: 1, startWithLorem: true }).startsWith("Lorem ipsum dolor sit amet")).toBe(true);
    expect(generateLorem({ unit: "words", count: 2, startWithLorem: true })).toBe("Lorem ipsum.");
    const fixed = generateLorem({ unit: "sentences", count: 1, startWithLorem: false }, () => 2);
    expect(fixed).toBe("Dolor dolor dolor dolor dolor dolor dolor dolor.");
    expect(listWords(generateLorem({ unit: "words", count: 300, startWithLorem: false }).toLowerCase()).every((word) => LOREM_WORDS.includes(word))).toBe(true);
  });
  it("rejects counts outside the stated range", () => {
    expect(() => generateLorem({ unit: "paragraphs", count: 51, startWithLorem: true })).toThrow("1 to 50");
    expect(() => generateLorem({ unit: "words", count: 1.5, startWithLorem: true })).toThrow("1 to 2000");
  });
});

describe("log file formatter", () => {
  const log = ["2026-12-09 10:00:00.123 INFO Server started on port 8080", "2026-12-09T10:00:01Z [warn] Disk at 91%", "2026-12-09 10:00:02 ERROR: Could not save user info", "    at save (app.js:10)", "plain line with an error inside", "ERROR 2026-12-09 10:00:03 level first"].join("\n");
  it("moves time and level into columns and copies the message exactly", () => {
    const entries = parseLog(log);
    expect(entries.map((e) => [e.line, e.time, e.level, e.message])).toEqual([
      [1, "2026-12-09 10:00:00.123", "INFO", "Server started on port 8080"],
      [2, "2026-12-09T10:00:01Z", "WARN", "Disk at 91%"],
      [3, "2026-12-09 10:00:02", "ERROR", "Could not save user info"],
      [5, "", "LOG", "plain line with an error inside"],
      [6, "2026-12-09 10:00:03", "ERROR", "level first"],
    ]);
    expect(entries[2].more).toEqual(["    at save (app.js:10)"]);
  });
  it("does not take a level word from inside the message", () => {
    expect(parseLog("2026-12-09 10:00:00 Saved user info")[0]).toMatchObject({ level: "LOG", message: "Saved user info" });
    expect(parseLog("Error while saving")[0]).toMatchObject({ level: "LOG", message: "Error while saving" });
    expect(parseLog("INFORMATION desk open")[0]).toMatchObject({ level: "LOG", message: "INFORMATION desk open" });
  });
  it("filters by level, keeps stack lines with their entry and totals every entry", () => {
    expect(formatLog(log, { show: "error" })).toBe("3  2026-12-09 10:00:02  ERROR  Could not save user info\n    at save (app.js:10)\n6  2026-12-09 10:00:03  ERROR  level first\n\nEntries: 5 (ERROR 2, WARN 1, INFO 1, LOG 1)\nShown: 2");
    expect(() => formatLog("INFO fine", { show: "error" })).toThrow("Choose a lower level");
  });
});

describe("cron expression parser", () => {
  it("expands lists, ranges, steps and names", () => {
    const s = parseCron("*/15 9-17 * jan,MAR mon-fri");
    expect(s.fields.map((f) => f.values)).toEqual([[0, 15, 30, 45], [9, 10, 11, 12, 13, 14, 15, 16, 17], Array.from({ length: 31 }, (_, i) => i + 1), [1, 3], [1, 2, 3, 4, 5]]);
    expect(parseCron("0 0 * * 7").fields[4].values).toEqual([0]);
    expect(parseCron("5/20 * * * *").fields[0].values).toEqual([5, 25, 45]);
    expect(parseCron("@daily").fields.map((f) => f.text)).toEqual(["0", "0", "*", "*", "*"]);
  });
  it("explains what is wrong", () => {
    expect(() => parseCron("60 * * * *")).toThrow("Minute \"60\": 60 is outside 0 to 59.");
    expect(() => parseCron("* * * *")).toThrow("This one has 4");
    expect(() => parseCron("0 0 * * * *")).toThrow("Seconds and year fields are not supported");
    expect(() => parseCron("0 0 L * *")).toThrow("not supported");
    expect(() => parseCron("0 0 5-1 * *")).toThrow("runs backwards");
    expect(() => parseCron("*/0 * * * *")).toThrow("step");
    expect(() => parseCron("@reboot")).toThrow("no schedule");
  });
  it("lists the next run times in UTC", () => {
    const from = new Date("2026-12-09T12:51:00Z"); // a Wednesday
    const iso = (expression: string, count: number) => nextRuns(parseCron(expression), from, count, "utc").map((d) => d.toISOString().slice(0, 16));
    expect(iso("*/15 9-17 * * 1-5", 3)).toEqual(["2026-12-09T13:00", "2026-12-09T13:15", "2026-12-09T13:30"]);
    expect(iso("0 0 1 1 *", 2)).toEqual(["2027-01-01T00:00", "2028-01-01T00:00"]);
    expect(iso("51 12 * * *", 1)).toEqual(["2026-12-10T12:51"]);
    expect(iso("0 0 29 2 *", 1)).toEqual(["2028-02-29T00:00"]);
    expect(iso("0 0 30 2 *", 1)).toEqual([]);
    // Both day fields set: the 13th or any Friday.
    expect(iso("0 0 13 * 5", 3)).toEqual(["2026-12-11T00:00", "2026-12-13T00:00", "2026-12-18T00:00"]);
  });
  it("writes the report", () => {
    expect(cronReport("30 8 * * mon", { zone: "utc", runs: 1 }, new Date("2026-12-09T12:51:00Z"))).toBe("Expression: 30 8 * * mon\n\nMinute: 30\nHour: 08\nDay of month: every day\nMonth: every month\nDay of week: Monday\n\nNext run (UTC):\nMon 2026-12-14 08:30");
    expect(() => cronReport("* * * * *", { zone: "utc", runs: 21 })).toThrow("1 to 20");
  });
});

describe("css unit converter", () => {
  it("converts with the font size and viewport the user sets", () => {
    expect(convertCssValue("24px", { fontSize: 16, viewportWidth: 1920, viewportHeight: 1080 })).toEqual({ px: "24", rem: "1.5", em: "1.5", pt: "18", pc: "1.5", in: "0.25", cm: "0.635", mm: "6.35", vw: "1.25", vh: "2.2222" });
    expect(convertCssValue("2rem", { fontSize: 10, viewportWidth: 1000, viewportHeight: 500 })).toMatchObject({ px: "20", vw: "2", vh: "4" });
    expect(convertCssValue("1in", { fontSize: 16, viewportWidth: 1920, viewportHeight: 1080 })).toMatchObject({ px: "96", pt: "72", cm: "2.54" });
    expect(convertCssValue("-.5em", { fontSize: 16, viewportWidth: 1920, viewportHeight: 1080 }).px).toBe("-8");
  });
  it("converts one value per line and rejects what it cannot read", () => {
    expect(cssUnitReport("16px\n\n12pt", { fontSize: 16, viewportWidth: 1920, viewportHeight: 1080 }).split("\n\n")).toHaveLength(3);
    expect(() => cssUnitReport("16", { fontSize: 16, viewportWidth: 1920, viewportHeight: 1080 })).toThrow("not a length");
    expect(() => cssUnitReport("16px", { fontSize: 0, viewportWidth: 1920, viewportHeight: 1080 })).toThrow("Font size");
  });
});

describe("timestamp converter", () => {
  const now = new Date("2026-12-09T12:00:00Z");
  it("reads a timestamp in the unit the user chose", () => {
    expect(timestampToDate("1700000000", "seconds", "UTC", now)).toBe("ISO 8601 (UTC): 2023-11-14T22:13:20.000Z\nUTC: Tue, 14 Nov 2023 22:13:20 GMT\nLocal time: 2023-11-14 22:13:20 UTC+00:00 (UTC)\n\nSeconds: 1700000000\nMilliseconds: 1700000000000");
    expect(timestampToDate("1700000000000", "milliseconds", "UTC", now)).toContain("ISO 8601 (UTC): 2023-11-14T22:13:20.000Z");
    expect(timestampToDate("1700000000", "seconds", "Asia/Karachi", now)).toContain("Local time: 2023-11-15 03:13:20 UTC+05:00 (Asia/Karachi)");
    expect(timestampToDate("1700000000", "seconds", "America/St_Johns", now)).toContain("Local time: 2023-11-14 18:43:20 UTC-03:30 (America/St_Johns)");
    expect(timestampToDate("-1", "seconds", "UTC", now)).toContain("1969-12-31T23:59:59.000Z");
  });
  it("does not guess the unit but points out a far-away result", () => {
    expect(timestampToDate("1700000000000", "seconds", "UTC", now)).toContain("change the unit");
    expect(timestampToDate("1700000000", "milliseconds", "UTC", now)).toContain("1970-01-20");
    expect(timestampToDate("1700000000", "seconds", "UTC", now)).not.toContain("Note:");
    expect(() => timestampToDate("12 Dec", "seconds", "UTC", now)).toThrow("switch the direction");
    expect(() => timestampToDate("99999999999999999999", "seconds", "UTC", now)).toThrow("too large");
  });
  it("reads ISO dates with a zone and rejects dates that do not exist", () => {
    expect(dateToTimestamp("2023-11-14T22:13:20Z", "UTC")).toContain("Seconds: 1700000000\nMilliseconds: 1700000000000");
    expect(dateToTimestamp("2023-11-15 03:13:20 +05:00", "UTC")).toContain("Seconds: 1700000000\n");
    expect(dateToTimestamp("2023-11-14T22:13:20.5Z", "UTC")).toContain("Milliseconds: 1700000000500");
    expect(dateToTimestamp("2023-11-14T22:13:20Z", "UTC")).toContain("Read as: UTC");
    expect(dateToTimestamp("2024-02-29", "UTC")).toContain("local time");
    expect(() => dateToTimestamp("2023-02-30T00:00:00Z", "UTC")).toThrow("does not exist");
    expect(() => dateToTimestamp("2023-11-14T25:00:00Z", "UTC")).toThrow("does not exist");
    expect(() => dateToTimestamp("14/11/2023", "UTC")).toThrow("Write the date as");
  });
});
