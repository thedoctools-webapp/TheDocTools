import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Excel Formula Extractor",
  slug: "excel-formula-extractor",
  category: "Excel Tools",
  description: "List every formula in a workbook with its sheet, cell and saved result",
  tier: "free",
  keywords: ["excel", "formula", "extract", "list", "audit", "spreadsheet"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "Which files can I add?", a: "Excel workbooks (.xlsx and .xlsm), the older .xls and OpenDocument .ods files, up to 50 MB. A workbook protected with a password is refused; remove the password in Excel first." },
    { q: "What if the file is not really a workbook?", a: "The tool reads the content of the file, not its name. A CSV file or a web page saved under an Excel name is refused with a message, because reading it as a workbook would change its cells without saying so." },
    { q: "What does the list show?", a: "The sheet, the cell, the formula as written, whether it is an array formula and over which cells, and the result saved in the file. Hidden sheets are included." },
    { q: "Is the result worked out here?", a: "No. The tool does not calculate. It shows the result Excel saved the last time the workbook was calculated, or \"No saved result\" when the file holds none." },
    { q: "Why do formulas in the CSV start with an apostrophe?", a: "So that opening the CSV in a spreadsheet shows each formula as text instead of running it. Negative results get one for the same reason." },
    { q: "How many formulas are shown?", a: "The first 500 on screen. The CSV always holds all of them." },
  ],
  howToSteps: ["Add one workbook", "Press List formulas", "Read the list on screen or download it as CSV"],
  related: ["excel-to-csv", "excel-sheet-splitter", "excel-to-json"],
  privacy: "local",
  input: { accept: ".xlsx,.xlsm,.xls,.ods", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "text/csv", fileName: "formulas.csv" },
};

export default config;
