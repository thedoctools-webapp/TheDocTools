import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON to Excel",
  slug: "json-to-excel",
  category: "Excel Tools",
  description: "Turn a JSON file or pasted JSON into an .xlsx workbook without losing leading zeros, long IDs or nested values",
  tier: "free",
  keywords: ["json","excel","xlsx","convert","spreadsheet","table"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and changed in your browser and never leaves your device." },
    { q: "Which JSON shapes work?", a: "A list of objects becomes one sheet with one row per object. An object whose values are all lists of objects becomes one sheet per key. Any other object becomes a single row. A bare value or an empty list is refused." },
    { q: "What happens to nested objects and lists?", a: "A nested object becomes columns named with dots, such as address.city. A list inside a row is written into one cell as JSON text. Nothing is dropped." },
    { q: "Are long numbers and codes kept?", a: "Yes. Text such as \"007\" stays text. A number too long for a spreadsheet number cell, such as a 20-digit ID, is written as text so no digit is lost, and the result line counts these." },
    { q: "Can a value become a live formula?", a: "No. Text that starts with = is stored as text." },
    { q: "What if the JSON has a mistake?", a: "Nothing is saved. The message names the line and column of the first mistake." },
  ],
  howToSteps: ["Add a JSON file, or paste JSON and press Use this text","Press Convert to Excel","Download the workbook"],
  related: ["excel-to-json","csv-to-excel","json-to-csv"],
  privacy: "local",
  input: {"accept":".json,.txt,application/json","multiple":false,"minFiles":1,"maxFiles":1,"maxSizeMb":50},
  output: {"mime":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","fileName":"workbook.xlsx"},
};

export default config;
