import {
  Combine, Scissors, Minimize2, FileOutput, FileInput,
  Image, ImageOff, RotateCw, Droplets, Lock, Unlock, ScanText, LayoutGrid,
  Trash2, FileCheck, Hash, Crop, PenTool, EyeOff, Zap, Wrench,
  Presentation, Table, Globe, Edit, GitCompare, Camera, Repeat,
  Move, Eraser, Type, Grid3X3, Instagram, LucideIcon,
  Maximize2, BookOpen, Images, Layers, Info, StickyNote, Code,
  FileText, Volume2, Mic, AlignLeft, ArrowUpDown, Copy, ListFilter,
  FileSpreadsheet, Merge, Split,
  Highlighter, Bookmark, ShieldCheck, BadgeCheck, Files, Replace,
  FlipHorizontal, Sun, Contrast, Palette, Frame, Sparkles, Focus,
  Search, Ruler, Clock, Regex, Binary, KeyRound, Fingerprint,
  Terminal, Eye, Box, FlipVertical, Radio, Shuffle, WrapText, Link,
  Key, FileType, Pentagon, ScanLine, ZoomIn, FileX,
  ImagePlus, FilePlus, Underline, Strikethrough, Pencil, ArrowRight,
  Mail, Printer, Shield,
} from "lucide-react";

export interface ToolDef {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  href: string;
  tags: string[];
  isPopular?: boolean;
  isNew?: boolean;
}

export interface ToolCategory {
  label: string;
  tools: ToolDef[];
}

export const categories: ToolCategory[] = [
  {
    label: "Organize PDF",
    tools: [
      { title: "Merge PDF", description: "Combine multiple PDFs into one document", icon: Combine, colorClass: "bg-tool-merge", href: "/merge-pdf", tags: ["merge", "combine", "join", "pdf"], isPopular: true },
      { title: "Split PDF", description: "Separate a PDF into individual pages", icon: Scissors, colorClass: "bg-tool-split", href: "/split-pdf", tags: ["split", "separate", "divide", "pdf"], isPopular: true },
      { title: "Remove Pages", description: "Delete unwanted pages from your PDF", icon: Trash2, colorClass: "bg-tool-remove", href: "/remove-pages", tags: ["remove", "delete", "pages", "pdf"] },
      { title: "Extract Pages", description: "Extract specific pages into a new PDF", icon: FileOutput, colorClass: "bg-tool-extract", href: "/extract-pages", tags: ["extract", "pages", "pdf"] },
      { title: "Organize Pages", description: "Reorder, delete or insert PDF pages", icon: LayoutGrid, colorClass: "bg-tool-organize", href: "/organize-pages", tags: ["organize", "reorder", "sort", "pdf"] },
      { title: "Scan to PDF", description: "Scan documents using your camera", icon: Camera, colorClass: "bg-tool-scan", href: "/scan-to-pdf", tags: ["scan", "camera", "document", "pdf"], isNew: true },
      { title: "Duplicate Pages", description: "Duplicate specific pages within your PDF", icon: Copy, colorClass: "bg-tool-organize", href: "/duplicate-pdf-pages", tags: ["duplicate", "copy", "pages", "pdf"], isNew: true },
      { title: "Insert Page", description: "Insert pages from another PDF at any position", icon: FilePlus, colorClass: "bg-tool-organize", href: "/insert-page-pdf", tags: ["insert", "add", "page", "pdf"], isNew: true },
      { title: "Replace Page", description: "Replace a page with another PDF", icon: Replace, colorClass: "bg-tool-organize", href: "/replace-pdf-page", tags: ["replace", "swap", "page", "pdf"], isNew: true },
      { title: "Split by Size", description: "Split PDF into parts with max file size", icon: Scissors, colorClass: "bg-tool-split", href: "/split-pdf-by-size", tags: ["split", "size", "parts", "pdf"], isNew: true },
    ],
  },
  {
    label: "Optimize PDF",
    tools: [
      { title: "Compress PDF", description: "Reduce file size without losing quality", icon: Minimize2, colorClass: "bg-tool-compress", href: "/compress-pdf", tags: ["compress", "reduce", "size", "optimize", "pdf"], isPopular: true },
      { title: "Optimize PDF", description: "Optimize PDF for fast web viewing", icon: Zap, colorClass: "bg-tool-optimize", href: "/optimize-pdf", tags: ["optimize", "web", "fast", "pdf"] },
      { title: "Optimize for Printing", description: "Optimize PDF for high-quality print", icon: Printer, colorClass: "bg-tool-optimize", href: "/optimize-pdf-printing", tags: ["optimize", "print", "quality", "pdf"], isNew: true },
      { title: "Repair PDF", description: "Fix broken or corrupted PDF files", icon: Wrench, colorClass: "bg-tool-repair", href: "/repair-pdf", tags: ["repair", "fix", "broken", "corrupted", "pdf"] },
      { title: "OCR PDF", description: "Make scanned PDFs searchable with OCR", icon: ScanText, colorClass: "bg-tool-ocr", href: "/ocr-pdf", tags: ["ocr", "scan", "text", "recognize", "searchable", "pdf"] },
      { title: "Remove Unused Objects", description: "Strip unused objects to reduce size", icon: Trash2, colorClass: "bg-tool-optimize", href: "/remove-unused-objects", tags: ["remove", "unused", "objects", "clean", "pdf"], isNew: true },
      { title: "Compress Images in PDF", description: "Reduce embedded image sizes", icon: Minimize2, colorClass: "bg-tool-compress", href: "/compress-images-pdf", tags: ["compress", "images", "reduce", "pdf"], isNew: true },
      { title: "Reduce Resolution", description: "Lower PDF resolution for smaller files", icon: Minimize2, colorClass: "bg-tool-compress", href: "/reduce-pdf-resolution", tags: ["reduce", "resolution", "dpi", "pdf"], isNew: true },
      { title: "Clean PDF", description: "Strip metadata and rebuild clean PDF", icon: Sparkles, colorClass: "bg-tool-optimize", href: "/clean-pdf", tags: ["clean", "strip", "metadata", "pdf"], isNew: true },
      { title: "Remove Hidden Data", description: "Remove hidden metadata and layers", icon: EyeOff, colorClass: "bg-tool-redact", href: "/remove-hidden-data", tags: ["hidden", "metadata", "remove", "privacy", "pdf"], isNew: true },
    ],
  },
  {
    label: "Convert to PDF",
    tools: [
      { title: "JPG to PDF", description: "Transform images into PDF documents", icon: Image, colorClass: "bg-tool-jpg-pdf", href: "/jpg-to-pdf", tags: ["jpg", "image", "convert", "pdf"], isPopular: true },
      { title: "PNG to PDF", description: "Convert PNG images into a PDF document", icon: Image, colorClass: "bg-tool-jpg-pdf", href: "/png-to-pdf", tags: ["png", "image", "convert", "pdf"], isNew: true },
      { title: "Word to PDF", description: "Convert Word documents to PDF format", icon: FileInput, colorClass: "bg-tool-word-pdf", href: "/word-to-pdf", tags: ["word", "docx", "convert", "pdf"], isPopular: true },
      { title: "PowerPoint to PDF", description: "Convert PPTX presentations to PDF", icon: Presentation, colorClass: "bg-tool-ppt-pdf", href: "/ppt-to-pdf", tags: ["powerpoint", "pptx", "presentation", "convert", "pdf"] },
      { title: "Excel to PDF", description: "Convert spreadsheets to PDF format", icon: Table, colorClass: "bg-tool-excel-pdf", href: "/excel-to-pdf", tags: ["excel", "xlsx", "spreadsheet", "convert", "pdf"] },
      { title: "HTML to PDF", description: "Convert web pages to PDF documents", icon: Globe, colorClass: "bg-tool-html-pdf", href: "/html-to-pdf", tags: ["html", "web", "webpage", "convert", "pdf"] },
      { title: "Email to PDF", description: "Convert email content to formatted PDF", icon: Mail, colorClass: "bg-tool-html-pdf", href: "/email-to-pdf", tags: ["email", "convert", "pdf"], isNew: true },
    ],
  },
  {
    label: "Convert from PDF",
    tools: [
      { title: "PDF to JPG", description: "Extract images from your PDF files", icon: ImageOff, colorClass: "bg-tool-pdf-jpg", href: "/pdf-to-jpg", tags: ["pdf", "jpg", "image", "extract", "convert"] },
      { title: "PDF to Word", description: "Convert PDF files to editable DOCX", icon: FileOutput, colorClass: "bg-tool-pdf-word", href: "/pdf-to-word", tags: ["pdf", "word", "docx", "convert"], isPopular: true },
      { title: "PDF to PowerPoint", description: "Convert PDF to PPTX presentations", icon: Presentation, colorClass: "bg-tool-pdf-ppt", href: "/pdf-to-ppt", tags: ["pdf", "powerpoint", "pptx", "convert"] },
      { title: "PDF to Excel", description: "Convert PDF tables to Excel spreadsheets", icon: Table, colorClass: "bg-tool-pdf-excel", href: "/pdf-to-excel", tags: ["pdf", "excel", "xlsx", "table", "convert"] },
      { title: "PDF to PDF/A", description: "Convert PDF to archival PDF/A format", icon: FileCheck, colorClass: "bg-tool-pdf-pdfa", href: "/pdf-to-pdfa", tags: ["pdf", "pdfa", "archive", "convert"] },
      { title: "PDF to PNG", description: "Convert PDF pages to PNG images", icon: Image, colorClass: "bg-tool-pdf-jpg", href: "/pdf-to-png", tags: ["pdf", "png", "image", "convert"], isNew: true },
    ],
  },
  {
    label: "Edit PDF",
    tools: [
      { title: "Rotate PDF", description: "Rotate pages to the correct orientation", icon: RotateCw, colorClass: "bg-tool-rotate", href: "/rotate-pdf", tags: ["rotate", "orientation", "pdf"] },
      { title: "Add Page Numbers", description: "Number every page of your PDF", icon: Hash, colorClass: "bg-tool-page-numbers", href: "/add-page-numbers", tags: ["page", "numbers", "pdf"] },
      { title: "Add Watermark", description: "Stamp text or images on your PDFs", icon: Droplets, colorClass: "bg-tool-watermark", href: "/add-watermark", tags: ["watermark", "stamp", "text", "pdf"] },
      { title: "Crop PDF", description: "Trim margins from your PDF pages", icon: Crop, colorClass: "bg-tool-crop", href: "/crop-pdf", tags: ["crop", "trim", "margin", "pdf"] },
      { title: "Edit PDF", description: "Edit text and images in your PDF", icon: Edit, colorClass: "bg-tool-edit", href: "/edit-pdf", tags: ["edit", "text", "modify", "pdf"] },
      { title: "Highlight PDF", description: "Highlight matching text in your PDF", icon: Highlighter, colorClass: "bg-tool-highlight", href: "/highlight-pdf", tags: ["highlight", "marker", "text", "pdf"], isNew: true },
      { title: "Replace Text in PDF", description: "Search and replace text in PDF pages", icon: Replace, colorClass: "bg-tool-replace-text", href: "/replace-text-pdf", tags: ["replace", "search", "text", "pdf"], isNew: true },
      { title: "Remove Watermark", description: "Remove watermark overlays from PDFs", icon: Eraser, colorClass: "bg-tool-remove-watermark", href: "/remove-watermark-pdf", tags: ["remove", "watermark", "clean", "pdf"], isNew: true },
    ],
  },
  {
    label: "PDF Security",
    tools: [
      { title: "Unlock PDF", description: "Remove password protection from PDFs", icon: Unlock, colorClass: "bg-tool-unlock", href: "/unlock-pdf", tags: ["unlock", "password", "remove", "pdf"] },
      { title: "Protect PDF", description: "Encrypt your PDFs with a password", icon: Lock, colorClass: "bg-tool-protect", href: "/protect-pdf", tags: ["protect", "encrypt", "password", "secure", "pdf"] },
      { title: "Sign PDF", description: "Draw your signature on a PDF", icon: PenTool, colorClass: "bg-tool-sign", href: "/sign-pdf", tags: ["sign", "signature", "pdf"] },
      { title: "Redact PDF", description: "Black out sensitive information", icon: EyeOff, colorClass: "bg-tool-redact", href: "/redact-pdf", tags: ["redact", "blackout", "sensitive", "pdf"] },
      { title: "Compare PDF", description: "Compare two PDFs side by side", icon: GitCompare, colorClass: "bg-tool-compare", href: "/compare-pdf", tags: ["compare", "diff", "side", "pdf"] },
      { title: "Add PDF Permissions", description: "Set print, copy, and edit restrictions", icon: ShieldCheck, colorClass: "bg-tool-permissions", href: "/add-pdf-permissions", tags: ["permissions", "restrict", "print", "copy", "pdf"], isNew: true },
      { title: "Digital Signature Validator", description: "Verify digital signatures in PDFs", icon: BadgeCheck, colorClass: "bg-tool-sig-validator", href: "/digital-signature-validator", tags: ["signature", "verify", "validate", "digital", "pdf"], isNew: true },
    ],
  },
  {
    label: "Advanced PDF",
    tools: [
      { title: "PDF Page Size Changer", description: "Resize PDF pages to any standard format", icon: Maximize2, colorClass: "bg-tool-page-size", href: "/pdf-page-size-changer", tags: ["resize", "page", "size", "a4", "letter", "pdf"], isNew: true },
      { title: "Add Header/Footer", description: "Insert headers and footers on every page", icon: BookOpen, colorClass: "bg-tool-header-footer", href: "/add-header-footer", tags: ["header", "footer", "text", "pdf"], isNew: true },
      { title: "Extract Images", description: "Pull all images out of a PDF file", icon: Images, colorClass: "bg-tool-extract-images", href: "/extract-images-pdf", tags: ["extract", "images", "pdf", "pictures"], isNew: true },
      { title: "Flatten PDF", description: "Flatten form fields and annotations", icon: Layers, colorClass: "bg-tool-flatten", href: "/flatten-pdf", tags: ["flatten", "forms", "annotations", "pdf"] },
      { title: "PDF Metadata Editor", description: "Edit title, author and document properties", icon: Info, colorClass: "bg-tool-metadata", href: "/pdf-metadata-editor", tags: ["metadata", "title", "author", "properties", "pdf"] },
      { title: "Annotate PDF", description: "Add text annotations and notes to PDF", icon: StickyNote, colorClass: "bg-tool-annotate", href: "/annotate-pdf", tags: ["annotate", "notes", "comments", "pdf"] },
      { title: "Fill PDF Forms", description: "Detect and fill form fields in PDFs", icon: FileInput, colorClass: "bg-tool-fill-forms", href: "/fill-pdf-forms", tags: ["fill", "forms", "fields", "pdf"], isNew: true },
      { title: "PDF Bookmark Editor", description: "Add and manage PDF bookmarks", icon: Bookmark, colorClass: "bg-tool-bookmark", href: "/pdf-bookmark-editor", tags: ["bookmark", "outline", "navigation", "pdf"], isNew: true },
    ],
  },
  {
    label: "PDF Batch",
    tools: [
      { title: "Batch PDF Converter", description: "Convert multiple PDFs to images at once", icon: Files, colorClass: "bg-tool-batch-convert", href: "/batch-pdf-converter", tags: ["batch", "convert", "multiple", "images", "pdf"], isNew: true },
      { title: "Bulk PDF Compression", description: "Compress multiple PDFs at once", icon: Minimize2, colorClass: "bg-tool-bulk-compress", href: "/bulk-pdf-compression", tags: ["bulk", "compress", "multiple", "batch", "pdf"], isNew: true },
    ],
  },
  {
    label: "Image Conversion",
    tools: [
      { title: "Image Converter", description: "Convert between JPG, PNG, WEBP, GIF and more", icon: Repeat, colorClass: "bg-tool-image-convert", href: "/image-converter", tags: ["image", "convert", "jpg", "png", "webp", "gif"], isPopular: true },
      { title: "PNG to JPG", description: "Convert PNG images to JPG format", icon: Image, colorClass: "bg-tool-png-jpg", href: "/png-to-jpg", tags: ["png", "jpg", "convert", "image"], isNew: true },
      { title: "JPG to PNG", description: "Convert JPG images to PNG with transparency", icon: Image, colorClass: "bg-tool-jpg-png", href: "/jpg-to-png", tags: ["jpg", "png", "convert", "image"], isNew: true },
      { title: "WebP to JPG", description: "Convert WebP to widely compatible JPG", icon: Image, colorClass: "bg-tool-webp-jpg", href: "/webp-to-jpg", tags: ["webp", "jpg", "convert", "image"], isNew: true },
      { title: "WebP to PNG", description: "Convert WebP images to lossless PNG", icon: Image, colorClass: "bg-tool-webp-png", href: "/webp-to-png", tags: ["webp", "png", "convert", "image"], isNew: true },
      { title: "JPG to WebP", description: "Convert JPG to modern WebP format", icon: Image, colorClass: "bg-tool-jpg-webp", href: "/jpg-to-webp", tags: ["jpg", "webp", "convert", "image"], isNew: true },
      { title: "PNG to WebP", description: "Convert PNG to WebP for better compression", icon: Image, colorClass: "bg-tool-png-webp", href: "/png-to-webp", tags: ["png", "webp", "convert", "image"], isNew: true },
      { title: "HEIC to JPG", description: "Convert Apple HEIC photos to JPG", icon: Image, colorClass: "bg-tool-heic-jpg", href: "/heic-to-jpg", tags: ["heic", "jpg", "apple", "convert", "image"], isNew: true },
      { title: "HEIC to PNG", description: "Convert Apple HEIC photos to PNG", icon: Image, colorClass: "bg-tool-heic-png", href: "/heic-to-png", tags: ["heic", "png", "apple", "convert", "image"], isNew: true },
      { title: "GIF to JPG", description: "Convert GIF images to JPG format", icon: Image, colorClass: "bg-tool-gif-jpg", href: "/gif-to-jpg", tags: ["gif", "jpg", "convert", "image"], isNew: true },
      { title: "SVG to PNG", description: "Convert SVG graphics to raster PNG", icon: Image, colorClass: "bg-tool-svg-png", href: "/svg-to-png", tags: ["svg", "png", "convert", "vector", "image"], isNew: true },
      { title: "SVG to JPG", description: "Convert SVG graphics to JPG images", icon: Image, colorClass: "bg-tool-svg-jpg", href: "/svg-to-jpg", tags: ["svg", "jpg", "convert", "vector", "image"], isNew: true },
      { title: "BMP to PNG", description: "Convert BMP bitmaps to PNG format", icon: Image, colorClass: "bg-tool-bmp-png", href: "/bmp-to-png", tags: ["bmp", "png", "convert", "bitmap", "image"], isNew: true },
    ],
  },
  {
    label: "Image Editing",
    tools: [
      { title: "Image Resizer", description: "Resize for Instagram, YouTube, Twitter and more", icon: Move, colorClass: "bg-tool-image-resize", href: "/image-resizer", tags: ["image", "resize", "instagram", "youtube", "social"] },
      { title: "Remove Background", description: "Cut out subject from photo instantly", icon: Eraser, colorClass: "bg-tool-remove-bg", href: "/remove-background", tags: ["remove", "background", "cutout", "image"], isPopular: true },
      { title: "Add Text to Photo", description: "Add captions, quotes and text overlays", icon: Type, colorClass: "bg-tool-add-text", href: "/add-text-to-photo", tags: ["text", "caption", "overlay", "photo", "image"] },
      { title: "Photo Collage", description: "Combine photos into grid layouts", icon: Grid3X3, colorClass: "bg-tool-collage", href: "/photo-collage", tags: ["collage", "grid", "combine", "photo", "image"] },
      { title: "Instagram Story Maker", description: "Design 1080x1920 stories with templates", icon: Instagram, colorClass: "bg-tool-story-maker", href: "/instagram-story-maker", tags: ["instagram", "story", "social", "template", "image"], isNew: true },
      { title: "Image Cropper", description: "Crop images with a draggable selection", icon: Crop, colorClass: "bg-tool-image-crop", href: "/image-cropper", tags: ["crop", "trim", "cut", "image"], isNew: true },
      { title: "Image Rotator", description: "Rotate images by 90°, 180° or 270°", icon: RotateCw, colorClass: "bg-tool-image-rotate", href: "/image-rotator", tags: ["rotate", "turn", "angle", "image"], isNew: true },
      { title: "Image Flipper", description: "Flip images horizontally or vertically", icon: FlipHorizontal, colorClass: "bg-tool-image-flip", href: "/image-flipper", tags: ["flip", "mirror", "horizontal", "vertical", "image"], isNew: true },
      { title: "Blur Image", description: "Apply adjustable blur effect", icon: Droplets, colorClass: "bg-tool-image-blur", href: "/blur-image", tags: ["blur", "gaussian", "smooth", "image"], isNew: true },
      { title: "Sharpen Image", description: "Increase edge sharpness and detail", icon: Zap, colorClass: "bg-tool-image-sharpen", href: "/sharpen-image", tags: ["sharpen", "detail", "edges", "image"], isNew: true },
      { title: "Adjust Brightness", description: "Control brightness level of images", icon: Sun, colorClass: "bg-tool-image-brightness", href: "/adjust-brightness", tags: ["brightness", "light", "dark", "image"], isNew: true },
      { title: "Adjust Contrast", description: "Modify image contrast for better detail", icon: Contrast, colorClass: "bg-tool-image-contrast", href: "/adjust-contrast", tags: ["contrast", "detail", "tone", "image"], isNew: true },
      { title: "Image Saturation", description: "Adjust color saturation from gray to vivid", icon: Palette, colorClass: "bg-tool-image-saturation", href: "/image-saturation", tags: ["saturation", "color", "vivid", "image"], isNew: true },
      { title: "Image Border", description: "Add borders with custom width and color", icon: Frame, colorClass: "bg-tool-image-border", href: "/image-border", tags: ["border", "frame", "outline", "image"], isNew: true },
      { title: "Image Filters", description: "Apply grayscale, sepia, vintage and more", icon: Sparkles, colorClass: "bg-tool-image-filters", href: "/image-filters", tags: ["filter", "grayscale", "sepia", "vintage", "image"], isNew: true },
      { title: "Background Blur", description: "Blur background while keeping center sharp", icon: Focus, colorClass: "bg-tool-image-bg-blur", href: "/image-background-blur", tags: ["background", "blur", "depth", "bokeh", "image"], isNew: true },
      { title: "Image Pixelate", description: "Apply pixelation effect to images", icon: Grid3X3, colorClass: "bg-tool-image-pixelate", href: "/image-pixelate", tags: ["pixelate", "mosaic", "pixel", "privacy", "image"], isNew: true },
    ],
  },
  {
    label: "Word Tools",
    tools: [
      { title: "Word to HTML", description: "Convert DOCX documents to clean HTML", icon: Code, colorClass: "bg-tool-word-html", href: "/word-to-html", tags: ["word", "docx", "html", "convert"] },
      { title: "Word to TXT", description: "Extract plain text from Word documents", icon: FileText, colorClass: "bg-tool-word-txt", href: "/word-to-txt", tags: ["word", "docx", "text", "extract", "convert"] },
      { title: "Word to JPG", description: "Convert DOCX pages to JPG images", icon: Image, colorClass: "bg-tool-word-jpg", href: "/word-to-jpg", tags: ["word", "docx", "jpg", "image", "convert"], isNew: true },
      { title: "Word to PNG", description: "Convert DOCX pages to PNG images", icon: Image, colorClass: "bg-tool-word-png", href: "/word-to-png", tags: ["word", "docx", "png", "image", "convert"], isNew: true },
      { title: "Word Splitter", description: "Split Word documents by headings", icon: Scissors, colorClass: "bg-tool-word-split", href: "/word-splitter", tags: ["word", "split", "sections", "headings"], isNew: true },
      { title: "Word Page Extractor", description: "Extract specific sections from DOCX", icon: FileOutput, colorClass: "bg-tool-word-extract", href: "/word-page-extractor", tags: ["word", "extract", "sections", "pages"], isNew: true },
      { title: "Word Compressor", description: "Reduce DOCX file size", icon: Minimize2, colorClass: "bg-tool-word-compress", href: "/word-compressor", tags: ["word", "compress", "reduce", "size"], isNew: true },
    ],
  },
  {
    label: "Excel Tools",
    tools: [
      { title: "Excel to CSV", description: "Convert Excel spreadsheets to CSV format", icon: FileSpreadsheet, colorClass: "bg-tool-excel-csv", href: "/excel-to-csv", tags: ["excel", "csv", "convert", "spreadsheet"], isPopular: true },
      { title: "CSV to Excel", description: "Convert CSV files to Excel format", icon: FileSpreadsheet, colorClass: "bg-tool-csv-excel", href: "/csv-to-excel", tags: ["csv", "excel", "convert", "spreadsheet"] },
      { title: "Excel to JSON", description: "Convert spreadsheet data to JSON format", icon: FileText, colorClass: "bg-tool-excel-json", href: "/excel-to-json", tags: ["excel", "json", "convert", "data"] },
      { title: "JSON to Excel", description: "Convert JSON data into Excel spreadsheets", icon: FileSpreadsheet, colorClass: "bg-tool-json-excel", href: "/json-to-excel", tags: ["json", "excel", "convert", "data"] },
      { title: "Excel Sheet Splitter", description: "Split multi-sheet workbooks into separate files", icon: Split, colorClass: "bg-tool-sheet-split", href: "/excel-sheet-splitter", tags: ["excel", "split", "sheets", "separate"] },
      { title: "Excel Sheet Merger", description: "Merge multiple Excel files into one workbook", icon: Merge, colorClass: "bg-tool-sheet-merge", href: "/excel-sheet-merger", tags: ["excel", "merge", "combine", "sheets"] },
      { title: "Excel Formula Extractor", description: "Find and list all formulas in a spreadsheet", icon: ListFilter, colorClass: "bg-tool-formula", href: "/excel-formula-extractor", tags: ["excel", "formula", "extract", "functions"] },
    ],
  },
  {
    label: "Text Tools",
    tools: [
      { title: "Text to Speech", description: "Convert text into natural spoken audio", icon: Volume2, colorClass: "bg-tool-tts", href: "/text-to-speech", tags: ["text", "speech", "audio", "voice", "tts"] },
      { title: "Speech to Text", description: "Transcribe spoken words into text", icon: Mic, colorClass: "bg-tool-stt", href: "/speech-to-text", tags: ["speech", "text", "transcribe", "voice", "stt"] },
      { title: "Word Counter", description: "Count words, characters, sentences and paragraphs", icon: AlignLeft, colorClass: "bg-tool-word-count", href: "/word-counter", tags: ["word", "count", "character", "sentence"] },
      { title: "Case Converter", description: "Convert text between uppercase, lowercase and more", icon: ArrowUpDown, colorClass: "bg-tool-case-convert", href: "/case-converter", tags: ["case", "uppercase", "lowercase", "title", "convert"] },
      { title: "Remove Duplicate Lines", description: "Remove repeated lines from your text", icon: Copy, colorClass: "bg-tool-dedup", href: "/remove-duplicate-lines", tags: ["duplicate", "remove", "lines", "unique", "deduplicate"] },
    ],
  },
  {
    label: "PowerPoint Tools",
    tools: [
      { title: "PPT to Images", description: "Extract images from PowerPoint presentations", icon: Image, colorClass: "bg-tool-ppt-images", href: "/ppt-to-images", tags: ["ppt", "pptx", "images", "extract", "convert"], isNew: true },
      { title: "PPT Splitter", description: "Split presentations into individual slides", icon: Scissors, colorClass: "bg-tool-ppt-split", href: "/ppt-splitter", tags: ["ppt", "split", "slides", "separate"], isNew: true },
      { title: "PPT Compressor", description: "Reduce PPTX file size", icon: Minimize2, colorClass: "bg-tool-ppt-compress", href: "/ppt-compressor", tags: ["ppt", "compress", "reduce", "size"], isNew: true },
    ],
  },
  {
    label: "Image Optimization",
    tools: [
      { title: "Image Compressor", description: "Compress images to reduce file size", icon: Minimize2, colorClass: "bg-tool-image-compress", href: "/image-compressor", tags: ["compress", "reduce", "size", "image"], isNew: true },
      { title: "JPG Compressor", description: "Compress JPG images with quality control", icon: Minimize2, colorClass: "bg-tool-jpg-compress", href: "/jpg-compressor", tags: ["jpg", "compress", "quality", "image"], isNew: true },
      { title: "PNG Compressor", description: "Compress PNG images by reducing dimensions", icon: Minimize2, colorClass: "bg-tool-png-compress", href: "/png-compressor", tags: ["png", "compress", "scale", "image"], isNew: true },
      { title: "WebP Compressor", description: "Compress images to WebP with adjustable quality", icon: Minimize2, colorClass: "bg-tool-webp-compress", href: "/webp-compressor", tags: ["webp", "compress", "quality", "image"], isNew: true },
      { title: "Image Metadata Viewer", description: "View detailed metadata and properties of images", icon: Info, colorClass: "bg-tool-metadata-viewer", href: "/image-metadata-viewer", tags: ["metadata", "exif", "properties", "image"], isNew: true },
      { title: "Remove Image Metadata", description: "Strip EXIF and metadata for privacy", icon: Eraser, colorClass: "bg-tool-remove-metadata", href: "/remove-image-metadata", tags: ["metadata", "remove", "exif", "privacy", "image"], isNew: true },
    ],
  },
  {
    label: "Image Utilities",
    tools: [
      { title: "Screenshot to Image", description: "Convert screenshots to downloadable images", icon: Camera, colorClass: "bg-tool-screenshot", href: "/screenshot-to-image", tags: ["screenshot", "convert", "download", "image"], isNew: true },
      { title: "Image Color Palette", description: "Extract dominant colors from any image", icon: Palette, colorClass: "bg-tool-color-palette", href: "/image-color-palette", tags: ["color", "palette", "extract", "image"], isNew: true },
      { title: "Image Format Detector", description: "Detect the true format of any image file", icon: Search, colorClass: "bg-tool-format-detect", href: "/image-format-detector", tags: ["format", "detect", "identify", "image"], isNew: true },
      { title: "Image DPI Checker", description: "Check DPI and print quality of images", icon: Ruler, colorClass: "bg-tool-dpi-checker", href: "/image-dpi-checker", tags: ["dpi", "resolution", "print", "quality", "image"], isNew: true },
    ],
  },
  {
    label: "JSON Tools",
    tools: [
      { title: "JSON Formatter", description: "Format and beautify JSON data", icon: Code, colorClass: "bg-tool-dev-json", href: "/json-formatter", tags: ["json", "format", "beautify", "developer"], isNew: true },
      { title: "JSON Validator", description: "Validate JSON syntax instantly", icon: Code, colorClass: "bg-tool-dev-json", href: "/json-validator", tags: ["json", "validate", "syntax", "developer"], isNew: true },
      { title: "JSON Minifier", description: "Minify JSON by removing whitespace", icon: Minimize2, colorClass: "bg-tool-dev-json", href: "/json-minifier", tags: ["json", "minify", "compact", "developer"], isNew: true },
      { title: "JSON to CSV", description: "Convert JSON arrays to CSV format", icon: FileSpreadsheet, colorClass: "bg-tool-dev-json", href: "/json-to-csv", tags: ["json", "csv", "convert", "developer"], isNew: true },
      { title: "JSON to XML", description: "Convert JSON data to XML format", icon: Code, colorClass: "bg-tool-dev-json", href: "/json-to-xml", tags: ["json", "xml", "convert", "developer"], isNew: true },
      { title: "JSON to YAML", description: "Convert JSON to YAML format", icon: Code, colorClass: "bg-tool-dev-json", href: "/json-to-yaml", tags: ["json", "yaml", "convert", "developer"], isNew: true },
      { title: "JSON to Base64", description: "Encode JSON as Base64 string", icon: Lock, colorClass: "bg-tool-dev-json", href: "/json-to-base64", tags: ["json", "base64", "encode", "developer"], isNew: true },
    ],
  },
  {
    label: "Encoding Tools",
    tools: [
      { title: "Base64 Encoder", description: "Encode text to Base64 format", icon: Lock, colorClass: "bg-tool-dev-encoding", href: "/base64-encoder", tags: ["base64", "encode", "developer"], isNew: true },
      { title: "Base64 Decoder", description: "Decode Base64 strings to text", icon: Unlock, colorClass: "bg-tool-dev-encoding", href: "/base64-decoder", tags: ["base64", "decode", "developer"], isNew: true },
      { title: "URL Encoder", description: "Encode text for safe use in URLs", icon: Globe, colorClass: "bg-tool-dev-encoding", href: "/url-encoder", tags: ["url", "encode", "percent", "developer"], isNew: true },
      { title: "URL Decoder", description: "Decode URL-encoded strings", icon: Globe, colorClass: "bg-tool-dev-encoding", href: "/url-decoder", tags: ["url", "decode", "developer"], isNew: true },
      { title: "HTML Encoder", description: "Encode special characters to HTML entities", icon: Code, colorClass: "bg-tool-dev-encoding", href: "/html-encoder", tags: ["html", "encode", "entities", "developer"], isNew: true },
      { title: "HTML Decoder", description: "Decode HTML entities to plain text", icon: Code, colorClass: "bg-tool-dev-encoding", href: "/html-decoder", tags: ["html", "decode", "entities", "developer"], isNew: true },
    ],
  },
  {
    label: "Code Formatters",
    tools: [
      { title: "HTML Beautifier", description: "Format and indent HTML code", icon: Code, colorClass: "bg-tool-dev-formatter", href: "/html-beautifier", tags: ["html", "beautify", "format", "developer"], isNew: true },
      { title: "CSS Beautifier", description: "Format and indent CSS code", icon: Code, colorClass: "bg-tool-dev-formatter", href: "/css-beautifier", tags: ["css", "beautify", "format", "developer"], isNew: true },
      { title: "JavaScript Beautifier", description: "Format and indent JavaScript code", icon: Code, colorClass: "bg-tool-dev-formatter", href: "/js-beautifier", tags: ["javascript", "beautify", "format", "developer"], isNew: true },
      { title: "HTML Minifier", description: "Minify HTML by removing whitespace", icon: Minimize2, colorClass: "bg-tool-dev-formatter", href: "/html-minifier", tags: ["html", "minify", "compress", "developer"], isNew: true },
      { title: "CSS Minifier", description: "Minify CSS by removing whitespace", icon: Minimize2, colorClass: "bg-tool-dev-formatter", href: "/css-minifier", tags: ["css", "minify", "compress", "developer"], isNew: true },
      { title: "JavaScript Minifier", description: "Minify JavaScript code", icon: Minimize2, colorClass: "bg-tool-dev-formatter", href: "/js-minifier", tags: ["javascript", "minify", "compress", "developer"], isNew: true },
    ],
  },
  {
    label: "Hash & Security",
    tools: [
      { title: "MD5 Hash Generator", description: "Generate MD5 hash from text", icon: Fingerprint, colorClass: "bg-tool-dev-hash", href: "/md5-generator", tags: ["md5", "hash", "checksum", "developer"], isNew: true },
      { title: "SHA1 Hash Generator", description: "Generate SHA-1 hash from text", icon: Fingerprint, colorClass: "bg-tool-dev-hash", href: "/sha1-generator", tags: ["sha1", "hash", "developer"], isNew: true },
      { title: "SHA256 Hash Generator", description: "Generate SHA-256 hash from text", icon: Fingerprint, colorClass: "bg-tool-dev-hash", href: "/sha256-generator", tags: ["sha256", "hash", "developer"], isNew: true },
      { title: "SHA512 Hash Generator", description: "Generate SHA-512 hash from text", icon: Fingerprint, colorClass: "bg-tool-dev-hash", href: "/sha512-generator", tags: ["sha512", "hash", "developer"], isNew: true },
      { title: "Password Generator", description: "Generate secure random passwords", icon: KeyRound, colorClass: "bg-tool-dev-hash", href: "/password-generator", tags: ["password", "generate", "secure", "developer"], isNew: true },
      { title: "UUID Generator", description: "Generate random UUID v4 identifiers", icon: Hash, colorClass: "bg-tool-dev-hash", href: "/uuid-generator", tags: ["uuid", "guid", "generate", "developer"], isNew: true },
    ],
  },
  {
    label: "Text Processing",
    tools: [
      { title: "Text Diff Checker", description: "Compare two texts and highlight differences", icon: GitCompare, colorClass: "bg-tool-dev-text", href: "/text-diff-checker", tags: ["diff", "compare", "text", "developer"], isNew: true },
      { title: "Line Sorter", description: "Sort lines of text alphabetically", icon: ArrowUpDown, colorClass: "bg-tool-dev-text", href: "/line-sorter", tags: ["sort", "lines", "alphabetical", "developer"], isNew: true },
      { title: "Text Reverser", description: "Reverse text by characters, words or lines", icon: Repeat, colorClass: "bg-tool-dev-text", href: "/text-reverser", tags: ["reverse", "text", "developer"], isNew: true },
    ],
  },
  {
    label: "Web Utilities",
    tools: [
      { title: "Regex Tester", description: "Test regular expressions with live matching", icon: Code, colorClass: "bg-tool-dev-web", href: "/regex-tester", tags: ["regex", "test", "pattern", "developer"], isNew: true },
      { title: "Timestamp Converter", description: "Convert between Unix timestamps and dates", icon: Clock, colorClass: "bg-tool-dev-web", href: "/timestamp-converter", tags: ["timestamp", "unix", "date", "convert", "developer"], isNew: true },
      { title: "Unix Time Converter", description: "View live Unix timestamp and conversions", icon: Clock, colorClass: "bg-tool-dev-web", href: "/unix-time-converter", tags: ["unix", "time", "live", "clock", "developer"], isNew: true },
      { title: "URL Parser", description: "Parse and analyze URL components", icon: Globe, colorClass: "bg-tool-dev-web", href: "/url-parser", tags: ["url", "parse", "query", "developer"], isNew: true },
      { title: "User Agent Parser", description: "Parse browser user agent strings", icon: Globe, colorClass: "bg-tool-dev-web", href: "/user-agent-parser", tags: ["user agent", "browser", "parse", "developer"], isNew: true },
      { title: "HTTP Header Parser", description: "Parse HTTP response headers", icon: Globe, colorClass: "bg-tool-dev-web", href: "/http-header-parser", tags: ["http", "headers", "parse", "developer"], isNew: true },
      { title: "Color Code Converter", description: "Convert between HEX, RGB, and HSL", icon: Palette, colorClass: "bg-tool-dev-web", href: "/color-code-converter", tags: ["color", "hex", "rgb", "hsl", "convert", "developer"], isNew: true },
      { title: "Lorem Ipsum Generator", description: "Generate placeholder text", icon: FileText, colorClass: "bg-tool-dev-web", href: "/lorem-ipsum-generator", tags: ["lorem", "ipsum", "placeholder", "text", "developer"], isNew: true },
      { title: "Random String Generator", description: "Generate cryptographically random strings", icon: Hash, colorClass: "bg-tool-dev-web", href: "/random-string-generator", tags: ["random", "string", "generate", "developer"], isNew: true },
    ],
  },
  {
    label: "Generators",
    tools: [
      { title: "QR Code Generator", description: "Generate QR codes from text or URLs", icon: Zap, colorClass: "bg-tool-prod-gen", href: "/qr-code-generator", tags: ["qr", "code", "generate", "url"], isNew: true },
      { title: "Barcode Generator", description: "Generate barcodes from text or numbers", icon: Zap, colorClass: "bg-tool-prod-gen", href: "/barcode-generator", tags: ["barcode", "generate", "code128"], isNew: true },
      { title: "Random Number Generator", description: "Generate random numbers within a range", icon: Hash, colorClass: "bg-tool-prod-gen", href: "/random-number-generator", tags: ["random", "number", "generate"], isNew: true },
      { title: "Random Name Generator", description: "Generate random full names", icon: Hash, colorClass: "bg-tool-prod-gen", href: "/random-name-generator", tags: ["random", "name", "generate"], isNew: true },
      { title: "Random Color Generator", description: "Generate random hex colors", icon: Palette, colorClass: "bg-tool-prod-gen", href: "/random-color-generator", tags: ["random", "color", "hex", "generate"], isNew: true },
      { title: "Random Password List", description: "Generate a list of secure passwords", icon: KeyRound, colorClass: "bg-tool-prod-gen", href: "/random-password-list", tags: ["password", "list", "generate", "secure"], isNew: true },
      { title: "Random Date Generator", description: "Generate random dates within a range", icon: Clock, colorClass: "bg-tool-prod-gen", href: "/random-date-generator", tags: ["random", "date", "generate"], isNew: true },
    ],
  },
  {
    label: "Converters",
    tools: [
      { title: "Unit Converter", description: "Convert between units of measurement", icon: Repeat, colorClass: "bg-tool-prod-conv", href: "/unit-converter", tags: ["unit", "convert", "measurement"], isNew: true },
      { title: "Length Converter", description: "Convert between length units", icon: Ruler, colorClass: "bg-tool-prod-conv", href: "/length-converter", tags: ["length", "convert", "meter", "feet"], isNew: true },
      { title: "Weight Converter", description: "Convert between weight units", icon: Repeat, colorClass: "bg-tool-prod-conv", href: "/weight-converter", tags: ["weight", "convert", "kg", "lb"], isNew: true },
      { title: "Temperature Converter", description: "Convert Celsius, Fahrenheit, Kelvin", icon: Repeat, colorClass: "bg-tool-prod-conv", href: "/temperature-converter", tags: ["temperature", "celsius", "fahrenheit", "kelvin"], isNew: true },
      { title: "Area Converter", description: "Convert between area units", icon: Repeat, colorClass: "bg-tool-prod-conv", href: "/area-converter", tags: ["area", "convert", "sqm", "sqft"], isNew: true },
      { title: "Speed Converter", description: "Convert between speed units", icon: Repeat, colorClass: "bg-tool-prod-conv", href: "/speed-converter", tags: ["speed", "convert", "mph", "kmh"], isNew: true },
      { title: "Time Converter", description: "Convert between time units", icon: Clock, colorClass: "bg-tool-prod-conv", href: "/time-converter", tags: ["time", "convert", "hours", "minutes"], isNew: true },
      { title: "Data Storage Converter", description: "Convert B, KB, MB, GB, TB", icon: Repeat, colorClass: "bg-tool-prod-conv", href: "/data-storage-converter", tags: ["data", "storage", "bytes", "convert"], isNew: true },
      { title: "Currency Converter", description: "Convert between currencies", icon: Repeat, colorClass: "bg-tool-prod-conv", href: "/currency-converter", tags: ["currency", "convert", "usd", "eur"], isNew: true },
    ],
  },
  {
    label: "Calculators",
    tools: [
      { title: "Percentage Calculator", description: "Calculate percentages quickly", icon: Repeat, colorClass: "bg-tool-prod-calc", href: "/percentage-calculator", tags: ["percentage", "calculate", "math"], isNew: true },
      { title: "Age Calculator", description: "Calculate exact age from birth date", icon: Clock, colorClass: "bg-tool-prod-calc", href: "/age-calculator", tags: ["age", "birthday", "calculate"], isNew: true },
      { title: "Date Difference Calculator", description: "Days between two dates", icon: Clock, colorClass: "bg-tool-prod-calc", href: "/date-difference-calculator", tags: ["date", "difference", "days", "calculate"], isNew: true },
      { title: "Time Duration Calculator", description: "Add or subtract time durations", icon: Clock, colorClass: "bg-tool-prod-calc", href: "/time-duration-calculator", tags: ["time", "duration", "add", "calculate"], isNew: true },
      { title: "Loan Calculator", description: "Calculate monthly loan payments", icon: Repeat, colorClass: "bg-tool-prod-calc", href: "/loan-calculator", tags: ["loan", "mortgage", "payment", "interest"], isNew: true },
      { title: "BMI Calculator", description: "Calculate Body Mass Index", icon: Repeat, colorClass: "bg-tool-prod-calc", href: "/bmi-calculator", tags: ["bmi", "body", "mass", "health"], isNew: true },
      { title: "Discount Calculator", description: "Calculate discounted price", icon: Repeat, colorClass: "bg-tool-prod-calc", href: "/discount-calculator", tags: ["discount", "sale", "price", "calculate"], isNew: true },
      { title: "Tip Calculator", description: "Calculate tip and split bill", icon: Repeat, colorClass: "bg-tool-prod-calc", href: "/tip-calculator", tags: ["tip", "bill", "split", "calculate"], isNew: true },
      { title: "Scientific Calculator", description: "Evaluate math expressions", icon: Repeat, colorClass: "bg-tool-prod-calc", href: "/scientific-calculator", tags: ["scientific", "math", "expression", "calculator"], isNew: true },
      { title: "Average Calculator", description: "Calculate mean, median, mode", icon: Repeat, colorClass: "bg-tool-prod-calc", href: "/average-calculator", tags: ["average", "mean", "median", "mode"], isNew: true },
    ],
  },
  {
    label: "Text Utilities",
    tools: [
      { title: "Character Counter", description: "Count characters, words, lines", icon: AlignLeft, colorClass: "bg-tool-prod-text", href: "/character-counter", tags: ["character", "count", "words", "text"], isNew: true },
      { title: "Sentence Counter", description: "Count sentences in text", icon: AlignLeft, colorClass: "bg-tool-prod-text", href: "/sentence-counter", tags: ["sentence", "count", "text"], isNew: true },
      { title: "Text Sorter", description: "Sort lines alphabetically", icon: ArrowUpDown, colorClass: "bg-tool-prod-text", href: "/text-sorter", tags: ["sort", "text", "alphabetical"], isNew: true },
      { title: "Remove Extra Spaces", description: "Clean up extra whitespace", icon: Eraser, colorClass: "bg-tool-prod-text", href: "/remove-extra-spaces", tags: ["spaces", "whitespace", "clean", "text"], isNew: true },
      { title: "Remove Duplicate Words", description: "Remove duplicate words", icon: Copy, colorClass: "bg-tool-prod-text", href: "/remove-duplicate-words", tags: ["duplicate", "words", "remove", "text"], isNew: true },
      { title: "Text Repeater", description: "Repeat text multiple times", icon: Repeat, colorClass: "bg-tool-prod-text", href: "/text-repeater", tags: ["repeat", "text", "multiply"], isNew: true },
      { title: "Text to List", description: "Convert text to numbered list", icon: AlignLeft, colorClass: "bg-tool-prod-text", href: "/text-to-list", tags: ["text", "list", "numbered", "convert"], isNew: true },
      { title: "List to Text", description: "Convert lists to plain text", icon: AlignLeft, colorClass: "bg-tool-prod-text", href: "/list-to-text", tags: ["list", "text", "plain", "convert"], isNew: true },
    ],
  },
  {
    label: "Misc Utilities",
    tools: [
      { title: "Color Palette Generator", description: "Generate harmonious color palettes", icon: Palette, colorClass: "bg-tool-prod-misc", href: "/color-palette-generator", tags: ["color", "palette", "generate", "design"], isNew: true },
      { title: "Gradient Generator", description: "Generate CSS gradient code", icon: Palette, colorClass: "bg-tool-prod-misc", href: "/gradient-generator", tags: ["gradient", "css", "generate", "design"], isNew: true },
      { title: "CSS Shadow Generator", description: "Generate box-shadow CSS code", icon: Palette, colorClass: "bg-tool-prod-misc", href: "/css-shadow-generator", tags: ["shadow", "css", "box-shadow", "generate"], isNew: true },
      { title: "Border Radius Generator", description: "Generate border-radius CSS", icon: Palette, colorClass: "bg-tool-prod-misc", href: "/border-radius-generator", tags: ["border", "radius", "css", "generate"], isNew: true },
      { title: "Markdown to HTML", description: "Convert Markdown to HTML", icon: Code, colorClass: "bg-tool-prod-misc", href: "/markdown-to-html", tags: ["markdown", "html", "convert"], isNew: true },
      { title: "HTML to Markdown", description: "Convert HTML to Markdown", icon: Code, colorClass: "bg-tool-prod-misc", href: "/html-to-markdown", tags: ["html", "markdown", "convert"], isNew: true },
      { title: "Emoji Picker", description: "Browse and copy emojis", icon: Zap, colorClass: "bg-tool-prod-misc", href: "/emoji-picker", tags: ["emoji", "copy", "browse"], isNew: true },
      { title: "Time Zone Converter", description: "Convert time between zones", icon: Clock, colorClass: "bg-tool-prod-misc", href: "/time-zone-converter", tags: ["timezone", "convert", "time", "zone"], isNew: true },
      { title: "UUID Validator", description: "Validate UUID format and version", icon: Hash, colorClass: "bg-tool-prod-misc", href: "/uuid-validator", tags: ["uuid", "validate", "format"], isNew: true },
    ],
  },
  {
    label: "Image Effects",
    tools: [
      { title: "Image to ASCII Art", description: "Convert images to ASCII art characters", icon: Terminal, colorClass: "bg-tool-dev-text", href: "/image-to-ascii", tags: ["ascii", "art", "text", "image"], isNew: true },
      { title: "Image Color Inverter", description: "Invert colors for a negative effect", icon: Contrast, colorClass: "bg-tool-image-filters", href: "/image-color-inverter", tags: ["invert", "negative", "color", "image"], isNew: true },
      { title: "Image Edge Detector", description: "Detect edges using Sobel operator", icon: ScanLine, colorClass: "bg-tool-image-filters", href: "/image-edge-detector", tags: ["edge", "detect", "sobel", "image"], isNew: true },
      { title: "Image Mosaic", description: "Create mosaic block effect", icon: Grid3X3, colorClass: "bg-tool-image-pixelate", href: "/image-mosaic", tags: ["mosaic", "block", "pixel", "image"], isNew: true },
      { title: "Image Tiler", description: "Repeat image as tile pattern", icon: LayoutGrid, colorClass: "bg-tool-image-filters", href: "/image-tiler", tags: ["tile", "repeat", "pattern", "image"], isNew: true },
      { title: "Image Reflection", description: "Add mirror reflection below image", icon: FlipVertical, colorClass: "bg-tool-image-flip", href: "/image-reflection", tags: ["reflection", "mirror", "image"], isNew: true },
      { title: "Image Noise", description: "Add film grain noise effect", icon: Sparkles, colorClass: "bg-tool-image-filters", href: "/image-noise", tags: ["noise", "grain", "film", "image"], isNew: true },
      { title: "Image Transparency Checker", description: "Check for transparent pixels", icon: Eye, colorClass: "bg-tool-image-filters", href: "/image-transparency-checker", tags: ["transparency", "alpha", "check", "image"], isNew: true },
      { title: "Image Watermark Previewer", description: "Position watermark text on images", icon: Droplets, colorClass: "bg-tool-watermark", href: "/image-watermark-previewer", tags: ["watermark", "position", "preview", "image"], isNew: true },
      { title: "Image Perspective", description: "Apply perspective skew transforms", icon: Box, colorClass: "bg-tool-image-filters", href: "/image-perspective", tags: ["perspective", "skew", "transform", "image"], isNew: true },
    ],
  },
  {
    label: "CSV & Data Tools",
    tools: [
      { title: "CSV Duplicate Remover", description: "Remove duplicate rows from CSV", icon: Trash2, colorClass: "bg-tool-dev-text", href: "/csv-duplicate-remover", tags: ["csv", "duplicate", "remove", "data"], isNew: true },
      { title: "CSV Column Sorter", description: "Sort CSV by column", icon: ArrowUpDown, colorClass: "bg-tool-dev-text", href: "/csv-column-sorter", tags: ["csv", "sort", "column", "data"], isNew: true },
      { title: "CSV Column Filter", description: "Keep only selected columns", icon: ListFilter, colorClass: "bg-tool-dev-text", href: "/csv-column-filter", tags: ["csv", "filter", "column", "data"], isNew: true },
      { title: "CSV Row Counter", description: "Count rows and columns in CSV", icon: Hash, colorClass: "bg-tool-dev-text", href: "/csv-row-counter", tags: ["csv", "count", "rows", "data"], isNew: true },
      { title: "JSON Key Extractor", description: "Extract all keys from JSON", icon: Key, colorClass: "bg-tool-dev-json", href: "/json-key-extractor", tags: ["json", "keys", "extract", "data"], isNew: true },
      { title: "JSON Flatten", description: "Flatten nested JSON to dot notation", icon: Layers, colorClass: "bg-tool-dev-json", href: "/json-flatten", tags: ["json", "flatten", "dot", "data"], isNew: true },
      { title: "JSON to Query String", description: "Convert JSON to URL query string", icon: Link, colorClass: "bg-tool-dev-json", href: "/json-to-query-string", tags: ["json", "query", "url", "data"], isNew: true },
      { title: "XML to JSON", description: "Convert XML to JSON format", icon: Code, colorClass: "bg-tool-dev-json", href: "/xml-to-json", tags: ["xml", "json", "convert", "data"], isNew: true },
      { title: "YAML to JSON", description: "Convert YAML to JSON format", icon: Code, colorClass: "bg-tool-dev-json", href: "/yaml-to-json", tags: ["yaml", "json", "convert", "data"], isNew: true },
      { title: "Log File Formatter", description: "Format log entries into readable output", icon: FileText, colorClass: "bg-tool-dev-text", href: "/log-file-formatter", tags: ["log", "format", "parse", "data"], isNew: true },
    ],
  },
  {
    label: "Text Conversion",
    tools: [
      { title: "Text to Morse Code", description: "Convert text to Morse code", icon: Radio, colorClass: "bg-tool-dev-encoding", href: "/text-to-morse", tags: ["morse", "code", "encode", "text"], isNew: true },
      { title: "Morse to Text", description: "Decode Morse code to text", icon: Radio, colorClass: "bg-tool-dev-encoding", href: "/morse-to-text", tags: ["morse", "decode", "text"], isNew: true },
      { title: "Text Mirror", description: "Mirror text horizontally", icon: FlipHorizontal, colorClass: "bg-tool-dev-text", href: "/text-mirror", tags: ["mirror", "reverse", "text"], isNew: true },
      { title: "Random Case", description: "Randomly capitalize letters", icon: Shuffle, colorClass: "bg-tool-dev-text", href: "/random-case", tags: ["random", "case", "text"], isNew: true },
      { title: "Text Prefix/Suffix", description: "Add prefix/suffix to every line", icon: WrapText, colorClass: "bg-tool-dev-text", href: "/text-prefix-suffix", tags: ["prefix", "suffix", "line", "text"], isNew: true },
      { title: "Remove Punctuation", description: "Strip all punctuation marks", icon: Eraser, colorClass: "bg-tool-dev-text", href: "/remove-punctuation", tags: ["punctuation", "remove", "clean", "text"], isNew: true },
      { title: "Text to Slug", description: "Convert text to URL slug", icon: Link, colorClass: "bg-tool-dev-web", href: "/text-to-slug", tags: ["slug", "url", "seo", "text"], isNew: true },
      { title: "Text Column Formatter", description: "Align text into columns", icon: AlignLeft, colorClass: "bg-tool-dev-text", href: "/text-column-formatter", tags: ["column", "align", "format", "text"], isNew: true },
      { title: "Text Wrap", description: "Wrap text at specified width", icon: WrapText, colorClass: "bg-tool-dev-text", href: "/text-wrap", tags: ["wrap", "width", "line", "text"], isNew: true },
      { title: "Text Encoding Detector", description: "Detect text encoding type", icon: Search, colorClass: "bg-tool-dev-encoding", href: "/text-encoding-detector", tags: ["encoding", "detect", "utf8", "text"], isNew: true },
    ],
  },
  {
    label: "Security Tools",
    tools: [
      { title: "HMAC Generator", description: "Generate HMAC authentication codes", icon: Fingerprint, colorClass: "bg-tool-dev-hash", href: "/hmac-generator", tags: ["hmac", "hash", "auth", "security"], isNew: true },
      { title: "Checksum Validator", description: "Compute SHA checksums for text", icon: ShieldCheck, colorClass: "bg-tool-dev-hash", href: "/checksum-validator", tags: ["checksum", "sha", "validate", "security"], isNew: true },
      { title: "File Integrity Checker", description: "Compute SHA-256 hash of any file", icon: FileCheck, colorClass: "bg-tool-dev-hash", href: "/file-integrity-checker", tags: ["file", "integrity", "hash", "security"], isNew: true },
      { title: "XOR Encrypt/Decrypt", description: "XOR cipher encryption and decryption", icon: Lock, colorClass: "bg-tool-dev-hash", href: "/xor-encrypt", tags: ["xor", "encrypt", "cipher", "security"], isNew: true },
    ],
  },
  {
    label: "Advanced Developer",
    tools: [
      { title: "HTTP Status Lookup", description: "Look up HTTP status code meanings", icon: Globe, colorClass: "bg-tool-dev-web", href: "/http-status-lookup", tags: ["http", "status", "code", "developer"], isNew: true },
      { title: "MIME Type Finder", description: "Find MIME type for file extensions", icon: FileType, colorClass: "bg-tool-dev-web", href: "/mime-type-finder", tags: ["mime", "type", "file", "developer"], isNew: true },
      { title: "CSS Unit Converter", description: "Convert between px, rem, em, pt", icon: Ruler, colorClass: "bg-tool-dev-web", href: "/css-unit-converter", tags: ["css", "unit", "convert", "px", "rem"], isNew: true },
      { title: "HTML Entity Lookup", description: "Search HTML entity names", icon: Code, colorClass: "bg-tool-dev-web", href: "/html-entity-lookup", tags: ["html", "entity", "lookup", "developer"], isNew: true },
      { title: "JS Obfuscator", description: "Basic JavaScript obfuscation", icon: Lock, colorClass: "bg-tool-dev-formatter", href: "/js-obfuscator", tags: ["javascript", "obfuscate", "developer"], isNew: true },
      { title: "JS Deobfuscator", description: "Deobfuscate JavaScript code", icon: Unlock, colorClass: "bg-tool-dev-formatter", href: "/js-deobfuscator", tags: ["javascript", "deobfuscate", "developer"], isNew: true },
    ],
  },
  {
    label: "UI / Design Tools",
    tools: [
      { title: "SVG Path Editor", description: "Edit and preview SVG path data", icon: PenTool, colorClass: "bg-tool-dev-web", href: "/svg-path-editor", tags: ["svg", "path", "editor", "design"], isNew: true },
      { title: "CSS Clip Path Generator", description: "Generate clip-path shapes", icon: Pentagon, colorClass: "bg-tool-dev-web", href: "/css-clip-path-generator", tags: ["clip", "path", "css", "shape", "design"], isNew: true },
      { title: "Favicon Preview", description: "Preview favicon at different sizes", icon: Image, colorClass: "bg-tool-dev-web", href: "/favicon-preview", tags: ["favicon", "preview", "icon", "design"], isNew: true },
    ],
  },
  {
    label: "PDF Viewer",
    tools: [
      { title: "PDF Page Zoom", description: "Zoom and navigate PDF pages", icon: ZoomIn, colorClass: "bg-tool-dev-json", href: "/pdf-page-zoom", tags: ["pdf", "zoom", "viewer"], isNew: true },
      { title: "PDF Reading Mode", description: "Distraction-free PDF reading", icon: BookOpen, colorClass: "bg-tool-dev-json", href: "/pdf-reading-mode", tags: ["pdf", "reading", "viewer"], isNew: true },
      { title: "PDF Blank Page Remover", description: "Detect and remove blank pages", icon: FileX, colorClass: "bg-tool-remove", href: "/pdf-blank-page-remover", tags: ["pdf", "blank", "remove", "clean"], isNew: true },
    ],
  },
];

export const allTools = categories.flatMap((category) => category.tools);

export const filterCategories = [
  { label: "All Tools", value: "all" },
  { label: "PDF Tools", value: "pdf", match: ["Organize PDF", "Optimize PDF", "Edit PDF", "PDF Security", "Advanced PDF", "PDF Batch", "PDF Viewer"] },
  { label: "Convert", value: "convert", match: ["Convert to PDF", "Convert from PDF", "Image Conversion"] },
  { label: "Image Tools", value: "image", match: ["Image Conversion", "Image Editing", "Image Optimization", "Image Utilities", "Image Effects"] },
  { label: "Word Tools", value: "word", match: ["Word Tools"] },
  { label: "Excel Tools", value: "excel", match: ["Excel Tools"] },
  { label: "Text Tools", value: "text", match: ["Text Tools", "Text Conversion"] },
  { label: "PowerPoint", value: "ppt", match: ["PowerPoint Tools"] },
  { label: "Developer", value: "dev", match: ["JSON Tools", "Encoding Tools", "Code Formatters", "Hash & Security", "Text Processing", "Web Utilities", "Advanced Developer"] },
  { label: "Productivity", value: "productivity", match: ["Generators", "Converters", "Calculators", "Text Utilities", "Misc Utilities"] },
  { label: "Data Tools", value: "data", match: ["CSV & Data Tools"] },
  { label: "Security", value: "security", match: ["Security Tools"] },
  { label: "Design", value: "design", match: ["UI / Design Tools"] },
];
