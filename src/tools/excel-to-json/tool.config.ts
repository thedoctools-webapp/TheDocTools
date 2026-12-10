import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Excel to JSON",
  slug: "excel-to-json",
  category: "Excel Tools",
  description: "Turn workbook sheets into JSON with numbers, dates and every column kept",
  tier: "free",
  keywords: ["excel", "json", "xlsx", "convert", "spreadsheet", "data"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "Which files can I add?", a: "Excel workbooks (.xlsx and .xlsm), the older .xls and OpenDocument .ods files, up to 50 MB. A workbook protected with a password is refused; remove the password in Excel first." },
    { q: "What if the file is not really a workbook?", a: "The tool reads the content of the file, not its name. A CSV file or a web page saved under an Excel name is refused with a message, because reading it as a workbook would change its cells without saying so." },
    { q: "What does the JSON look like?", a: "With all sheets, an object with one entry per sheet name. With the first sheet only, just that sheet's rows. Rows are objects keyed by the first row's column names, or plain lists if you choose that layout." },
    { q: "How are dates written?", a: "As ISO text such as \"2024-03-05\" by default. Excel stores a date as a day count (45356 for that date); choose \"Stored number\" if you want that count instead." },
    { q: "What about blank or repeated column names?", a: "Nothing is dropped. A blank column name becomes \"Column C\" after its column letter and a repeated name gets (2), (3). Empty cells are written as null so every row has every column." },
    { q: "Are empty rows kept?", a: "In the object layout fully empty rows are skipped and counted in the result line. In the list layout every row is kept so positions match the sheet." },
    { q: "What happens to formulas?", a: "The saved result is written. A formula with no saved result becomes null and is counted in the result line." },
    { q: "Are numbers changed?", a: "No. Each number is written exactly as stored, with no rounding to what the cell format shows." },
  ],
  howToSteps: ["Add one workbook", "Choose the sheets, the row layout and how dates are written", "Press Convert to JSON and download the file"],
  related: ["json-to-excel", "excel-to-csv", "json-formatter"],
  privacy: "local",
  input: { accept: ".xlsx,.xlsm,.xls,.ods", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "application/json", fileName: "workbook.json" },
};

export default config;
