// Programmatic SEO: format-to-format landing pages.
// Each entry maps a keyword-rich URL slug to a canonical tool + copy blocks.
// Consumed by /convert/:pair and by the sitemap generator.

export interface ConverterPair {
  slug: string;             // URL: /convert/{slug}
  from: string;             // e.g. "JPG"
  to: string;               // e.g. "PDF"
  toolHref: string;         // canonical tool path
  toolTitle: string;
  aliases?: string[];       // extra spellings the intro copy mentions
  useCases: string[];
  faqs: { q: string; a: string }[];
  /** A conversion with no single tool: this tool is run first, then `toolHref`. */
  via?: { href: string; title: string; note?: string };
}

const limitFaq = (q: string, a: string) => ({ q, a });

const commonFaq = (from: string, to: string) => [
  {
    q: `Is converting ${from} to ${to} free?`,
    a: `Yes. The ${from} to ${to} conversion is free to use and needs no account.`,
  },
  {
    q: `Are my files uploaded to a server?`,
    a: `No. Files never leave your device. The ${from} to ${to} conversion runs in your browser.`,
  },
  {
    q: `Does the converter work on mobile?`,
    a: `Yes. The ${from} to ${to} conversion runs in the browser on phones, tablets and computers. Large files are faster on a computer.`,
  },
];

export const converterPairs: ConverterPair[] = [
  {
    slug: "jpg-to-pdf",
    from: "JPG",
    to: "PDF",
    toolHref: "/jpg-to-pdf",
    toolTitle: "JPG to PDF Converter",
    aliases: ["jpeg to pdf", "photo to pdf", "picture to pdf"],
    useCases: [
      "Combine phone photos into a single PDF for expense reports",
      "Turn scanned receipts into an archivable document",
      "Prepare portfolios and photo submissions in PDF format",
    ],
    faqs: commonFaq("JPG", "PDF"),
  },
  {
    slug: "jpeg-to-pdf",
    from: "JPEG",
    to: "PDF",
    toolHref: "/jpg-to-pdf",
    toolTitle: "JPEG to PDF Converter",
    aliases: ["jpg to pdf"],
    useCases: [
      "Bundle .jpeg scans into a single PDF for email",
      "Keep photo evidence together in one file",
      "Put JPEG pictures in order in one PDF for printing",
    ],
    faqs: commonFaq("JPEG", "PDF"),
  },
  {
    slug: "png-to-pdf",
    from: "PNG",
    to: "PDF",
    toolHref: "/png-to-pdf",
    toolTitle: "PNG to PDF Converter",
    useCases: [
      "Put screenshots into one PDF report",
      "Combine UI mockups into a single review-ready PDF",
      "Turn design comps into portable proofs for clients",
    ],
    faqs: commonFaq("PNG", "PDF"),
  },
  {
    slug: "webp-to-pdf",
    from: "WebP",
    to: "PDF",
    toolHref: "/jpg-to-pdf",
    toolTitle: "JPG to PDF Converter",
    via: { href: "/webp-to-jpg", title: "WebP to JPG Converter" },
    useCases: [
      "Put WebP screenshots into one PDF to share",
      "Gather WebP product photos into one PDF for printing",
      "Keep WebP pictures in a format every device opens",
    ],
    faqs: [limitFaq("Is there a direct WebP to PDF converter?", "Not yet. Convert the WebP pictures to JPG first, then add the JPG files to JPG to PDF. Both steps run in your browser."), ...commonFaq("WebP", "PDF")],
  },
  {
    slug: "heic-to-pdf",
    from: "HEIC",
    to: "PDF",
    toolHref: "/jpg-to-pdf",
    toolTitle: "JPG to PDF Converter",
    via: { href: "/heic-to-jpg", title: "HEIC to JPG Converter", note: "HEIC to JPG works in any current browser." },
    aliases: ["iphone photo to pdf"],
    useCases: [
      "Put iPhone HEIC photos into a PDF every device opens",
      "Gather several iPhone photos into one PDF",
      "Prepare HEIC receipts for reimbursement submissions",
    ],
    faqs: [limitFaq("Is there a direct HEIC to PDF converter?", "Not yet. Convert the HEIC photos to JPG first, then add the JPG files to JPG to PDF. Both steps run in your browser."), ...commonFaq("HEIC", "PDF")],
  },
  {
    slug: "word-to-pdf",
    from: "Word",
    to: "PDF",
    toolHref: "/word-to-pdf",
    toolTitle: "Word to PDF Converter",
    aliases: ["docx to pdf"],
    useCases: [
      "Send a letter or contract as a PDF",
      "Share a report with its tables and pictures in a format every device opens",
      "Turn a draft into pages for printing",
    ],
    faqs: [limitFaq("Is the layout of the document kept?", "Partly. Text, headings, lists, tables, PNG and JPG pictures, header and footer are carried over and set again on new pages. Fonts, spacing and the places where pages end differ from Word, and only .docx files are read."), ...commonFaq("Word", "PDF")],
  },
  {
    slug: "docx-to-pdf",
    from: "DOCX",
    to: "PDF",
    toolHref: "/word-to-pdf",
    toolTitle: "DOCX to PDF Converter",
    useCases: [
      "Save a DOCX file as a PDF before sending it",
      "Make a printable copy of a Word draft",
      "Give readers without Word a copy they can open",
    ],
    faqs: [limitFaq("Is the layout of the document kept?", "Partly. Text, headings, lists, tables, PNG and JPG pictures, header and footer are carried over and set again on new pages. Fonts, spacing and the places where pages end differ from Word, and only .docx files are read."), ...commonFaq("DOCX", "PDF")],
  },
  {
    slug: "excel-to-pdf",
    from: "Excel",
    to: "PDF",
    toolHref: "/excel-to-pdf",
    toolTitle: "Excel to PDF Converter",
    aliases: ["xlsx to pdf", "spreadsheet to pdf"],
    useCases: [
      "Share a sheet with someone who has no spreadsheet program",
      "Attach a report table to an email",
      "Keep a dated copy of the values in a sheet",
    ],
    faqs: [limitFaq("Is the look of the sheet kept?", "Partly. Each visible sheet is printed as a grid with its shown values, column widths, merged cells, bold, italic, colours, fills and borders. Fonts differ, charts and pictures are not drawn, and formulas are not recalculated."), ...commonFaq("Excel", "PDF")],
  },
  {
    slug: "xlsx-to-pdf",
    from: "XLSX",
    to: "PDF",
    toolHref: "/excel-to-pdf",
    toolTitle: "XLSX to PDF Converter",
    useCases: [
      "Convert budget XLSX files into email-friendly PDFs",
      "Keep a snapshot of the values in a sheet",
      "Share the values of an XLSX sheet with people who lack Excel",
    ],
    faqs: [limitFaq("Is the look of the sheet kept?", "Partly. Each visible sheet is printed as a grid with its shown values, column widths, merged cells, bold, italic, colours, fills and borders. Fonts differ, charts and pictures are not drawn, and formulas are not recalculated."), ...commonFaq("XLSX", "PDF")],
  },
  {
    slug: "ppt-to-pdf",
    from: "PowerPoint",
    to: "PDF",
    toolHref: "/ppt-to-pdf",
    toolTitle: "PowerPoint to PDF Converter",
    aliases: ["pptx to pdf", "slides to pdf"],
    useCases: [
      "Share a deck with someone who has no slide program",
      "Post a handout of a talk for attendees",
      "Keep a searchable copy of a presentation",
    ],
    faqs: [limitFaq("Are the slide designs kept?", "Partly. Each slide becomes a page of its own size with its text boxes, PNG and JPG pictures, tables, simple shapes and background colour in place. Fonts differ, and charts, SmartArt, effects and animations are not drawn. Only .pptx files are read."), ...commonFaq("PowerPoint", "PDF")],
  },
  {
    slug: "pptx-to-pdf",
    from: "PPTX",
    to: "PDF",
    toolHref: "/ppt-to-pdf",
    toolTitle: "PPTX to PDF Converter",
    useCases: [
      "Make a PDF copy of a PPTX training deck",
      "Keep the wording of a board presentation on file",
      "Give reviewers the slides without the slide program",
    ],
    faqs: [limitFaq("Are the slide designs kept?", "Partly. Each slide becomes a page of its own size with its text boxes, PNG and JPG pictures, tables, simple shapes and background colour in place. Fonts differ, and charts, SmartArt, effects and animations are not drawn."), ...commonFaq("PPTX", "PDF")],
  },
  {
    slug: "html-to-pdf",
    from: "HTML",
    to: "PDF",
    toolHref: "/html-to-pdf",
    toolTitle: "HTML to PDF Converter",
    aliases: ["webpage to pdf"],
    useCases: [
      "Save clean articles for offline reading",
      "Save the text of a page you have the HTML for",
      "Keep the wording of terms of service on file",
    ],
    faqs: [limitFaq("Is the page design kept?", "Partly. You paste the HTML or add an .html file. Headings, lists, tables with borders, text and background colours and pictures stored inside the HTML are carried over in one column. Layout rules, web fonts and pictures on the web are not, and a web address cannot be fetched."), ...commonFaq("HTML", "PDF")],
  },
  {
    slug: "pdf-to-word",
    from: "PDF",
    to: "Word",
    toolHref: "/pdf-to-word",
    toolTitle: "PDF to Word Converter",
    aliases: ["pdf to docx"],
    useCases: [
      "Recover editable text from a legacy contract PDF",
      "Reuse content from published reports in a new brief",
      "Take the text of a PDF handout into Word for translating",
    ],
    faqs: [limitFaq("Is the layout kept?", "Partly. The text is carried over in paragraphs with its sizes, tables are rebuilt from text that lines up in columns, pictures are placed, and repeated page headers and footers move into the Word header and footer. Fonts, colours, columns and exact places are not kept. A scanned PDF holds no text to take, so run OCR PDF on it first."), ...commonFaq("PDF", "Word")],
  },
  {
    slug: "pdf-to-docx",
    from: "PDF",
    to: "DOCX",
    toolHref: "/pdf-to-word",
    toolTitle: "PDF to DOCX Converter",
    useCases: [
      "Extract PDF paragraphs for editing in Microsoft Word",
      "Pull the text of typed meeting notes into a DOCX draft",
      "Rework PDF proposals into new pitches",
    ],
    faqs: [limitFaq("Is the layout kept?", "Partly. The text is carried over in paragraphs with its sizes, tables are rebuilt from text that lines up in columns, pictures are placed, and repeated page headers and footers move into the Word header and footer. Fonts, colours, columns and exact places are not kept. A scanned PDF holds no text to take, so run OCR PDF on it first."), ...commonFaq("PDF", "DOCX")],
  },
  {
    slug: "pdf-to-jpg",
    from: "PDF",
    to: "JPG",
    toolHref: "/pdf-to-jpg",
    toolTitle: "PDF to JPG Converter",
    aliases: ["pdf to image", "pdf to jpeg"],
    useCases: [
      "Post PDF pages to social media as images",
      "Use a PDF page as a picture in a presentation",
      "Preview PDF thumbnails inside a chat message",
    ],
    faqs: commonFaq("PDF", "JPG"),
  },
  {
    slug: "pdf-to-png",
    from: "PDF",
    to: "PNG",
    toolHref: "/pdf-to-png",
    toolTitle: "PDF to PNG Converter",
    useCases: [
      "Export crisp PDF diagrams for web use",
      "Save a signed page as a picture",
      "Save a PDF page that holds a logo as a PNG picture",
    ],
    faqs: commonFaq("PDF", "PNG"),
  },
  {
    slug: "pdf-to-excel",
    from: "PDF",
    to: "Excel",
    toolHref: "/pdf-to-excel",
    toolTitle: "PDF to Excel Converter",
    aliases: ["pdf to xlsx", "pdf table to excel"],
    useCases: [
      "Recover tabular data from bank statement PDFs",
      "Pull invoice line items into a working spreadsheet",
      "Turn PDF price lists into filterable Excel tables",
    ],
    faqs: [limitFaq("How are tables found?", "Text that sits on the same line of a page becomes one row, and a column border is placed where a clear gap runs down the page. Drawn table lines are not read, so check the columns afterwards. A scanned PDF holds no text to take."), ...commonFaq("PDF", "Excel")],
  },
  {
    slug: "pdf-to-ppt",
    from: "PDF",
    to: "PowerPoint",
    toolHref: "/pdf-to-ppt",
    toolTitle: "PDF to PowerPoint Converter",
    useCases: [
      "Show a PDF report as slides, one page per slide",
      "Present a deck that was sent to you as a PDF",
      "Add your own slides before or after the PDF pages",
    ],
    faqs: [limitFaq("Can I edit the text on the slides?", "No. Each PDF page is placed on its own slide as a picture, so the text cannot be edited in PowerPoint."), ...commonFaq("PDF", "PowerPoint")],
  },
  {
    slug: "pdf-to-pdfa",
    from: "PDF",
    to: "PDF/A",
    toolHref: "/pdf-to-pdfa",
    toolTitle: "PDF Archival Metadata Preparation",
    useCases: [
      "Prepare basic document metadata before archival review",
      "Set a useful title and creator on a PDF archive copy",
      "Organize a PDF before checking PDF/A conformance with a dedicated validator",
    ],
    faqs: commonFaq("PDF", "PDF/A"),
  },
  {
    slug: "email-to-pdf",
    from: "Email",
    to: "PDF",
    toolHref: "/email-to-pdf",
    toolTitle: "Email to PDF Converter",
    useCases: [
      "Keep the wording of an important email as a PDF",
      "Attach purchase confirmations to expense reports",
      "File the text of a newsletter as a PDF",
    ],
    faqs: [limitFaq("Can I add an email file?", "Yes, an .eml file, or you can type the email in. Attachments are listed by name but not included, pictures on the web are never fetched, and Outlook .msg files are not read."), ...commonFaq("Email", "PDF")],
  },
];

export const converterPairMap: Record<string, ConverterPair> =
  Object.fromEntries(converterPairs.map((p) => [p.slug, p]));

export function getConverterPair(slug?: string): ConverterPair | undefined {
  if (!slug) return undefined;
  return converterPairMap[slug.toLowerCase()];
}
