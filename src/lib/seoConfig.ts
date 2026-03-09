interface SEOMeta {
  title: string;
  description: string;
}

export const seoConfig: Record<string, SEOMeta> = {
  "/": {
    title: "DocTools – Free Online PDF & Image Tools",
    description: "Edit, convert, compress, merge, and split PDFs online for free. Fast, secure, and easy-to-use PDF tools trusted by millions.",
  },
  "/merge-pdf": {
    title: "Merge PDF – Combine PDF Files Online Free",
    description: "Merge multiple PDF files into one document. Fast, free, and no registration required.",
  },
  "/split-pdf": {
    title: "Split PDF – Extract Pages from PDF Online",
    description: "Split a PDF file into separate pages or extract specific pages. Free online tool.",
  },
  "/compress-pdf": {
    title: "Compress PDF – Reduce PDF File Size Online",
    description: "Compress PDF files to reduce size without losing quality. Free online PDF compressor.",
  },
  "/rotate-pdf": {
    title: "Rotate PDF – Rotate PDF Pages Online Free",
    description: "Rotate PDF pages individually or all at once. Free, fast, and easy.",
  },
  "/pdf-to-word": {
    title: "PDF to Word – Convert PDF to DOCX Online",
    description: "Convert PDF documents to editable Word files for free. Preserves formatting.",
  },
  "/word-to-pdf": {
    title: "Word to PDF – Convert DOCX to PDF Online",
    description: "Convert Word documents to PDF format. Free, fast, and reliable.",
  },
  "/jpg-to-pdf": {
    title: "JPG to PDF – Convert Images to PDF Online",
    description: "Convert JPG, PNG, and other images to PDF. Combine multiple images into one PDF.",
  },
  "/pdf-to-jpg": {
    title: "PDF to JPG – Convert PDF to Images Online",
    description: "Extract images from PDF or convert each page to a JPG file. Free online tool.",
  },
  "/add-watermark": {
    title: "Add Watermark to PDF – Stamp PDF Online",
    description: "Add text or image watermarks to your PDF files. Free online watermark tool.",
  },
  "/protect-pdf": {
    title: "Protect PDF – Add Password to PDF Online",
    description: "Encrypt and password-protect your PDF files. Free and secure.",
  },
  "/unlock-pdf": {
    title: "Unlock PDF – Remove PDF Password Online",
    description: "Remove password protection from PDF files. Free online PDF unlocker.",
  },
  "/ocr-pdf": {
    title: "OCR PDF – Extract Text from Scanned PDFs",
    description: "Use OCR to convert scanned PDFs into searchable and editable text. Free online.",
  },
  "/organize-pages": {
    title: "Organize PDF Pages – Reorder PDF Online",
    description: "Drag and drop to reorder, delete, or rotate PDF pages. Free online tool.",
  },
  "/remove-pages": {
    title: "Remove PDF Pages – Delete Pages from PDF",
    description: "Remove specific pages from your PDF document. Free and easy.",
  },
  "/extract-pages": {
    title: "Extract PDF Pages – Pull Pages from PDF",
    description: "Extract specific pages from a PDF file into a new document. Free online.",
  },
  "/add-page-numbers": {
    title: "Add Page Numbers to PDF Online Free",
    description: "Automatically add page numbers to your PDF documents. Customize position and format.",
  },
  "/crop-pdf": {
    title: "Crop PDF – Trim PDF Pages Online",
    description: "Crop PDF pages to remove unwanted margins and white space. Free online tool.",
  },
  "/sign-pdf": {
    title: "Sign PDF – Add Signature to PDF Online",
    description: "Sign PDF documents online with drawn or typed signatures. Free e-sign tool.",
  },
  "/redact-pdf": {
    title: "Redact PDF – Black Out Sensitive Information",
    description: "Permanently redact sensitive content in PDF files. Free online redaction tool.",
  },
  "/optimize-pdf": {
    title: "Optimize PDF – Reduce PDF Size for Web",
    description: "Optimize PDF files for web publishing. Reduce file size while maintaining quality.",
  },
  "/repair-pdf": {
    title: "Repair PDF – Fix Corrupted PDF Files",
    description: "Repair damaged or corrupted PDF files online. Free PDF repair tool.",
  },
  "/pdf-to-pdfa": {
    title: "PDF to PDF/A – Convert for Archiving",
    description: "Convert PDF files to PDF/A format for long-term archiving. Free online converter.",
  },
  "/ppt-to-pdf": {
    title: "PPT to PDF – Convert PowerPoint to PDF",
    description: "Convert PowerPoint presentations to PDF format. Free and fast.",
  },
  "/excel-to-pdf": {
    title: "Excel to PDF – Convert Spreadsheets to PDF",
    description: "Convert Excel spreadsheets to PDF format. Free online converter.",
  },
  "/html-to-pdf": {
    title: "HTML to PDF – Convert Web Pages to PDF",
    description: "Convert HTML pages and URLs to PDF documents. Free online tool.",
  },
  "/pdf-to-ppt": {
    title: "PDF to PPT – Convert PDF to PowerPoint",
    description: "Convert PDF files to editable PowerPoint presentations. Free online.",
  },
  "/pdf-to-excel": {
    title: "PDF to Excel – Convert PDF to Spreadsheet",
    description: "Extract tables from PDF into Excel spreadsheets. Free online converter.",
  },
  "/edit-pdf": {
    title: "Edit PDF – Modify PDF Files Online",
    description: "Edit PDF text, images, and pages directly in your browser. Free online editor.",
  },
  "/compare-pdf": {
    title: "Compare PDF – Find Differences Between PDFs",
    description: "Compare two PDF documents side by side and highlight differences. Free online.",
  },
  "/scan-to-pdf": {
    title: "Scan to PDF – Convert Scans to PDF",
    description: "Convert scanned images and documents to searchable PDF files. Free online.",
  },
  "/image-converter": {
    title: "Image Converter – Convert Images Online Free",
    description: "Convert between image formats: JPG, PNG, WEBP, GIF, and more. Free online.",
  },
  "/image-resizer": {
    title: "Image Resizer – Resize Images Online Free",
    description: "Resize images to any dimension. Free online image resizer with quality control.",
  },
  "/remove-background": {
    title: "Remove Background – AI Background Remover",
    description: "Remove image backgrounds automatically with AI. Free online tool.",
  },
  "/add-text-to-photo": {
    title: "Add Text to Photo – Online Text Editor",
    description: "Add custom text overlays to your photos. Free online photo text editor.",
  },
  "/photo-collage": {
    title: "Photo Collage Maker – Create Collages Online",
    description: "Create beautiful photo collages with customizable layouts. Free online tool.",
  },
  "/instagram-story-maker": {
    title: "Instagram Story Maker – Create Stories Online",
    description: "Design Instagram stories with templates and custom elements. Free online creator.",
  },
  "/pricing": {
    title: "Pricing – DocTools Plans & Features",
    description: "Choose the right DocTools plan for your needs. Free, Premium, and Business options.",
  },
  "/login": {
    title: "Sign In – DocTools",
    description: "Sign in to your DocTools account to access your dashboard and tools.",
  },
  "/register": {
    title: "Create Account – DocTools",
    description: "Create a free DocTools account to get started with PDF tools.",
  },
};

export const getPageSEO = (path: string): SEOMeta => {
  return seoConfig[path] || {
    title: "DocTools – Free Online PDF Tools",
    description: "Edit, convert, compress, merge, and split PDFs online for free.",
  };
};
