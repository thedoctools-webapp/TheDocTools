import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Excel to PDF",
  slug: "excel-to-pdf",
  category: "Convert to PDF",
  description: "Turn the sheets of a workbook into PDF pages with their widths, colours and borders",
  tier: "free",
  keywords: ["excel", "xlsx", "xls", "csv", "spreadsheet", "workbook", "convert", "pdf"],
  faq: [
    { q: "What is carried over?", a: "Excel to PDF prints every visible sheet as a grid: the values as the workbook shows them (dates, money and percentages in their formats), column widths, merged cells, bold, italic, text sizes and colours, cell fills, borders and each sheet's page direction. Long typed text runs over the empty cells beside it as it does on the sheet, and otherwise wraps inside its cell, so nothing is cut off." },
    { q: "Will the PDF look exactly like a printout from Excel?", a: "No. Excel to PDF uses its own fonts and decides itself where pages end. Charts, pictures and shapes are not drawn, and conditional colours, page headers and footers, print areas and manual page breaks are not applied. When an exact copy matters, export the PDF from Excel or another spreadsheet program." },
    { q: "Are formulas calculated?", a: "No. Excel to PDF prints the results saved in the file. A formula that has no saved result prints empty, and the result says how many there were; opening and saving the workbook in Excel stores the results." },
    { q: "What happens to hidden sheets, rows and columns?", a: "Excel to PDF leaves them out and says so in the result, naming the hidden sheets." },
    { q: "What if a sheet is wider than the page?", a: "By default Excel to PDF shrinks the sheet until its columns fit the page width, down to 40%. Columns that still do not fit, or all further columns when you choose to keep the size, follow on later pages. A number or date is never broken over two lines: its column is widened instead." },
    { q: "Which files can I add?", a: "Excel to PDF reads .xlsx, .xlsm, .xls, .ods and .csv files. Colours, borders and text styles are read from .xlsx and .xlsm files; the other types print as a plain grid. A password-protected workbook is refused." },
    { q: "Is my workbook uploaded?", a: "No. Excel to PDF works in your browser and the file never leaves your device. A font file is fetched from this site when the sheets need accented or non-Latin letters; nothing is sent." },
  ],
  howToSteps: ["Add one workbook or CSV file", "Choose the paper, page direction and how wide sheets are handled", "Press Convert to PDF and download the file"],
  related: ["pdf-to-excel", "excel-to-csv", "excel-sheet-splitter", "word-to-pdf"],
  privacy: "local",
  input: { accept: ".xlsx,.xlsm,.xls,.ods,.csv", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "application/pdf", fileName: "workbook.pdf" },
};

export default config;
