# How to pick a data tool

A decision guide for the DocTools Data category hub.

## Start with the outcome

| Outcome | Pick |
|---|---|
| Give an analyst a spreadsheet from a CSV | CSV to Excel |
| Feed a pipeline that wants CSV | Excel to CSV |
| Share an API response as a workbook | JSON to Excel |

## Decision rules

1. **Confirm the delimiter.** Commas are not universal; European exports use
   semicolons, log exports use tabs.
2. **Watch encoding.** UTF-8 with BOM prevents mojibake in Excel on Windows.
3. **Type matters.** Prefer XLSX for anything with dates, currency, or long
   numeric IDs, so leading zeros survive.

## Anti-patterns

- Do not open a CSV directly in Excel if precision matters; long IDs get
  silently truncated. Convert to XLSX first.
- Do not flatten deeply nested JSON blindly; review the preview before export.
