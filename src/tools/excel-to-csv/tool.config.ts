import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Excel to CSV",
  slug: "excel-to-csv",
  category: "Excel Tools",
  description: "Save every sheet of a workbook as CSV with dates written out and no digits lost",
  tier: "free",
  keywords: ["excel", "csv", "xlsx", "xls", "convert", "spreadsheet", "tsv"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "Which files can I add?", a: "Excel workbooks (.xlsx and .xlsm), the older .xls and OpenDocument .ods files, up to 50 MB. A workbook protected with a password is refused; remove the password in Excel first." },
    { q: "What if the file is not really a workbook?", a: "The tool reads the content of the file, not its name. A CSV file or a web page saved under an Excel name is refused with a message, because reading it as a workbook would change its cells without saying so." },
    { q: "Are all sheets converted?", a: "Yes, unless you choose the first sheet only. A CSV file holds one table, so each sheet becomes its own file and they are downloaded together as a ZIP. Empty sheets are skipped and hidden sheets are included; the result line says how many of each." },
    { q: "How are dates written?", a: "As ISO text by default, such as 2024-03-05 or 2024-03-05 13:45:00, read straight from the stored date so no time zone can move it. You can instead write dates exactly as Excel shows them. Elapsed times such as 30:00 are left as they are." },
    { q: "How are numbers written?", a: "With every digit the file stores by default, so 0.1 shown as 10.00% is written as 0.1. Choose \"As shown in Excel\" to write 10.00% and 1,234.50 instead." },
    { q: "What happens to formulas?", a: "The saved result of each formula is written, not the formula. A formula with no saved result comes out empty and the result line counts them." },
    { q: "What is the formula guard?", a: "A text cell that starts with = + - or @ would be run as a formula when the CSV is opened in a spreadsheet. With the guard on, such a cell gets a leading apostrophe. Number cells, including negative numbers, are never touched. Turn the guard off if another program will read the file." },
    { q: "Which text encoding is used?", a: "UTF-8 with a byte order mark, so Excel shows accented and non-Latin text correctly. Lines end with CR LF." },
  ],
  howToSteps: ["Add one workbook", "Choose which sheets, the separator and how numbers and dates are written", "Press Convert to CSV and download the file, or a ZIP when there are several sheets"],
  related: ["csv-to-excel", "excel-to-json", "excel-sheet-splitter"],
  privacy: "local",
  input: { accept: ".xlsx,.xlsm,.xls,.ods", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "text/csv", fileName: "sheet.csv" },
};

export default config;
