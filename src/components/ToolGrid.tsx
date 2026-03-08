import {
  Combine, Scissors, Minimize2, FileOutput, FileInput,
  Image, ImageOff, RotateCw, Droplets, Lock, Unlock, ScanText, LayoutGrid,
} from "lucide-react";
import ToolCard from "./ToolCard";

const tools = [
  { title: "Merge PDF", description: "Combine multiple PDFs into one document", icon: Combine, colorClass: "bg-tool-merge", href: "/merge-pdf" },
  { title: "Split PDF", description: "Separate a PDF into individual pages", icon: Scissors, colorClass: "bg-tool-split", href: "/split-pdf" },
  { title: "Compress PDF", description: "Reduce file size without losing quality", icon: Minimize2, colorClass: "bg-tool-compress", href: "/compress-pdf" },
  { title: "PDF to Word", description: "Convert PDF files to editable DOCX", icon: FileOutput, colorClass: "bg-tool-pdf-word", href: "/pdf-to-word" },
  { title: "Word to PDF", description: "Convert Word documents to PDF format", icon: FileInput, colorClass: "bg-tool-word-pdf", href: "/word-to-pdf" },
  { title: "JPG to PDF", description: "Transform images into PDF documents", icon: Image, colorClass: "bg-tool-jpg-pdf", href: "/jpg-to-pdf" },
  { title: "PDF to JPG", description: "Extract images from your PDF files", icon: ImageOff, colorClass: "bg-tool-pdf-jpg", href: "/pdf-to-jpg" },
  { title: "Rotate PDF", description: "Rotate pages to the correct orientation", icon: RotateCw, colorClass: "bg-tool-rotate", href: "/rotate-pdf" },
  { title: "Add Watermark", description: "Stamp text or images on your PDFs", icon: Droplets, colorClass: "bg-tool-watermark", href: "/add-watermark" },
  { title: "Protect PDF", description: "Encrypt your PDFs with a password", icon: Lock, colorClass: "bg-tool-protect", href: "/protect-pdf" },
  { title: "Unlock PDF", description: "Remove password protection from PDFs", icon: Unlock, colorClass: "bg-tool-unlock", href: "/unlock-pdf" },
  { title: "OCR PDF", description: "Make scanned PDFs searchable with OCR", icon: ScanText, colorClass: "bg-tool-ocr", href: "/ocr-pdf" },
  { title: "Organize Pages", description: "Reorder, delete or insert PDF pages", icon: LayoutGrid, colorClass: "bg-tool-organize", href: "/organize-pages" },
];

const ToolGrid = () => {
  return (
    <section id="tools" className="py-20">
      <div className="container">
        <div className="mb-12 text-center">
          <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
            All the tools you'll ever need
          </h2>
          <p className="mt-3 text-muted-foreground">
            Select a tool below to get started — it's free, fast, and secure.
          </p>
        </div>
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {tools.map((tool, i) => (
            <ToolCard key={tool.title} {...tool} delay={0.05 * i} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default ToolGrid;
