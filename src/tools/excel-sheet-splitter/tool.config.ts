import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Excel Sheet Splitter",
  slug: "excel-sheet-splitter",
  category: "Excel Tools",
  description: "Save each sheet of a workbook as its own .xlsx file, keeping formulas and date formats",
  tier: "free",
  keywords: ["excel", "split", "sheets", "separate", "workbook", "xlsx"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "Which files can I add?", a: "Excel workbooks (.xlsx and .xlsm), the older .xls and OpenDocument .ods files, up to 50 MB. A workbook protected with a password is refused; remove the password in Excel first." },
    { q: "What if the file is not really a workbook?", a: "The tool reads the content of the file, not its name. A CSV file or a web page saved under an Excel name is refused with a message, because reading it as a workbook would change its cells without saying so." },
    { q: "What is kept and what is lost?", a: "Cell values, formulas, number and date formats, merged cells and column widths are kept. Colours, fonts, borders, charts, pictures, drop-down lists, conditional formatting, named ranges and macros are not. Check the result before deleting the original." },
    { q: "What happens to formulas that use another sheet?", a: "They are kept as written, but the sheet they point at is no longer in the same file, so Excel will show an error or an old result. The result line counts these formulas." },
    { q: "What about hidden sheets?", a: "They are split too and become visible in their own file, unless you tick \"Leave out hidden sheets\"." },
    { q: "How are the files named?", a: "Each file is named after its sheet. Characters a file name cannot hold are replaced with _ and every file is saved as .xlsx, whatever the type of the original." },
  ],
  howToSteps: ["Add one workbook with two or more sheets", "Choose whether hidden sheets are left out", "Press Split sheets and download the ZIP of workbooks"],
  related: ["excel-sheet-merger", "excel-to-csv", "excel-formula-extractor"],
  privacy: "local",
  input: { accept: ".xlsx,.xlsm,.xls,.ods", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "application/zip", fileName: "excel-sheet-splitter.zip" },
};

export default config;
