import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Excel Sheet Merger",
  slug: "excel-sheet-merger",
  category: "Excel Tools",
  description: "Put the sheets of 2 to 20 workbooks into one .xlsx file, keeping formulas and date formats",
  tier: "free",
  keywords: ["excel", "merge", "combine", "workbook", "sheets", "xlsx"],
  faq: [
    { q: "Are my files uploaded?", a: "No. The files are read and merged in your browser and never leave your device." },
    { q: "Which files can I add?", a: "Excel workbooks (.xlsx and .xlsm), the older .xls and OpenDocument .ods files, up to 50 MB. A workbook protected with a password is refused; remove the password in Excel first." },
    { q: "What if the file is not really a workbook?", a: "The tool reads the content of the file, not its name. A CSV file or a web page saved under an Excel name is refused with a message, because reading it as a workbook would change its cells without saying so." },
    { q: "Are rows joined into one sheet?", a: "No. Every sheet stays a sheet of its own, in the order of the files." },
    { q: "What if two sheets have the same name?", a: "The later one gets (2), (3) and so on, within Excel's limit of 31 characters. The result line lists every rename. A formula that named a renamed sheet now points at the sheet that kept the name, so check such formulas." },
    { q: "What is kept and what is lost?", a: "Cell values, formulas, number and date formats, merged cells and column widths are kept. Colours, fonts, borders, charts, pictures, drop-down lists, conditional formatting, named ranges and macros are not. Hidden sheets stay hidden." },
    { q: "Why was my merge refused over dates?", a: "Excel files count dates from 1900 or, in some older Mac files, from 1904. Mixing the two in one workbook would move every date in one of them by four years, so the tool stops and names the file instead." },
  ],
  howToSteps: ["Add 2 to 20 workbooks and put them in order", "Press Merge workbooks", "Download the merged workbook"],
  related: ["excel-sheet-splitter", "excel-to-csv", "csv-to-excel"],
  privacy: "local",
  input: { accept: ".xlsx,.xlsm,.xls,.ods", multiple: true, minFiles: 2, maxFiles: 20, maxSizeMb: 50 },
  output: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileName: "merged-workbook.xlsx" },
};

export default config;
