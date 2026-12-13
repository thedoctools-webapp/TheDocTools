import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF to Excel",
  slug: "pdf-to-excel",
  category: "Convert from PDF",
  description: "Put the text of PDF tables into spreadsheet rows and columns",
  tier: "free",
  keywords: ["pdf", "excel", "xlsx", "csv", "table", "spreadsheet", "convert", "rows", "columns"],
  faq: [
    { q: "How are rows and columns found?", a: "PDF to Excel reads where the text sits. Text on one line becomes a row. A column border is placed wherever a clear gap runs down the page between pieces of text. It does not read drawn table lines, so check the columns afterwards." },
    { q: "Which tables work best?", a: "Tables with clear space between columns, such as statements, price lists and reports. Cells with several lines of text become several rows, and merged cells land in the column where their text starts." },
    { q: "Are numbers changed?", a: "No. A cell becomes a number only when the sheet shows exactly the same characters back, such as 42 or -1.5. Codes like 007, amounts like 1,200.00 and dates stay text, so nothing is lost. You can also keep every cell as text." },
    { q: "Can a cell from the PDF run as a formula?", a: "No. Text such as =2+3 is saved as text in the workbook, and in CSV it gets a leading apostrophe so a spreadsheet does not run it." },
    { q: "It says my PDF has no text. Why?", a: "A scanned PDF is a set of pictures and holds no text to take. Run OCR PDF on it first, then convert the result." },
    { q: "Are my PDFs uploaded?", a: "No. PDF to Excel reads the file in your browser and it never leaves your device." },
  ],
  howToSteps: ["Add one PDF", "Choose the pages, one sheet per page or a single sheet, and Excel or CSV", "Press Convert to Excel, download the file and check the columns"],
  related: ["excel-to-pdf", "pdf-to-word", "excel-to-csv", "ocr-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fileName: "tables.xlsx", label: "XLSX or CSV" },
};

export default config;
