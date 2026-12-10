import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSV to Excel",
  slug: "csv-to-excel",
  category: "Excel Tools",
  description: "Turn a CSV file into an .xlsx workbook without losing leading zeros, long IDs or dates",
  tier: "free",
  keywords: ["csv", "excel", "xlsx", "convert", "spreadsheet", "tsv"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "Will codes like 007 keep their zeros?", a: "Yes. A cell becomes a number only when Excel would show the very same characters back, such as 42 or -1.5. Codes like 007, long IDs, 1.50, 1e5 and dates stay text exactly as written. The result line counts them." },
    { q: "Which separators are read?", a: "Comma, semicolon, tab and pipe. Left on automatic, the one that appears most often in the first line is used and the result line names it. Quoted cells may hold separators and line breaks." },
    { q: "Can I keep everything as text?", a: "Yes. Choose \"Keep every cell as text\" and no cell is turned into a number." },
    { q: "Are formulas in the CSV run?", a: "No. A cell such as =SUM(A1:A3) is stored as text, never as a live formula." },
    { q: "Which text encodings are read?", a: "UTF-8 and UTF-16. A file that is neither is read as Windows-1252, the usual encoding of older Excel exports, and the result line says so. If accented letters look wrong, save the CSV as UTF-8 and convert again." },
    { q: "Is there a size limit?", a: "The file may be up to 50 MB, and an Excel sheet holds at most 1,048,576 rows and 16,384 columns. A larger table is refused instead of being cut off." },
  ],
  howToSteps: ["Add one CSV, TSV or text file", "Choose the separator and whether plain numbers become number cells", "Press Convert to Excel and download the workbook"],
  related: ["excel-to-csv", "json-to-excel", "csv-formatter"],
  privacy: "local",
  input: { accept: ".csv,.tsv,.txt", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileName: "workbook.xlsx" },
};

export default config;
