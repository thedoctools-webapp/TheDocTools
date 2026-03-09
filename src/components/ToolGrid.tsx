import {
  Combine, Scissors, Minimize2, FileOutput, FileInput,
  Image, ImageOff, RotateCw, Droplets, Lock, Unlock, ScanText, LayoutGrid,
  Trash2, FileCheck, Hash, Crop, PenTool, EyeOff, Zap, Wrench,
  Presentation, Table, Globe, Edit, GitCompare, Camera, Search,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import ToolCard from "./ToolCard";

interface ToolDef {
  title: string;
  description: string;
  icon: any;
  colorClass: string;
  href: string;
}

const categories: { label: string; tools: ToolDef[] }[] = [
  {
    label: "Organize PDF",
    tools: [
      { title: "Merge PDF", description: "Combine multiple PDFs into one document", icon: Combine, colorClass: "bg-tool-merge", href: "/merge-pdf" },
      { title: "Split PDF", description: "Separate a PDF into individual pages", icon: Scissors, colorClass: "bg-tool-split", href: "/split-pdf" },
      { title: "Remove Pages", description: "Delete unwanted pages from your PDF", icon: Trash2, colorClass: "bg-tool-remove", href: "/remove-pages" },
      { title: "Extract Pages", description: "Extract specific pages into a new PDF", icon: FileOutput, colorClass: "bg-tool-extract", href: "/extract-pages" },
      { title: "Organize Pages", description: "Reorder, delete or insert PDF pages", icon: LayoutGrid, colorClass: "bg-tool-organize", href: "/organize-pages" },
      { title: "Scan to PDF", description: "Scan documents using your camera", icon: Camera, colorClass: "bg-tool-scan", href: "/scan-to-pdf" },
    ],
  },
  {
    label: "Optimize PDF",
    tools: [
      { title: "Compress PDF", description: "Reduce file size without losing quality", icon: Minimize2, colorClass: "bg-tool-compress", href: "/compress-pdf" },
      { title: "Optimize PDF", description: "Optimize PDF for fast web viewing", icon: Zap, colorClass: "bg-tool-optimize", href: "/optimize-pdf" },
      { title: "Repair PDF", description: "Fix broken or corrupted PDF files", icon: Wrench, colorClass: "bg-tool-repair", href: "/repair-pdf" },
      { title: "OCR PDF", description: "Make scanned PDFs searchable with OCR", icon: ScanText, colorClass: "bg-tool-ocr", href: "/ocr-pdf" },
    ],
  },
  {
    label: "Convert to PDF",
    tools: [
      { title: "JPG to PDF", description: "Transform images into PDF documents", icon: Image, colorClass: "bg-tool-jpg-pdf", href: "/jpg-to-pdf" },
      { title: "Word to PDF", description: "Convert Word documents to PDF format", icon: FileInput, colorClass: "bg-tool-word-pdf", href: "/word-to-pdf" },
      { title: "PowerPoint to PDF", description: "Convert PPTX presentations to PDF", icon: Presentation, colorClass: "bg-tool-ppt-pdf", href: "/ppt-to-pdf" },
      { title: "Excel to PDF", description: "Convert spreadsheets to PDF format", icon: Table, colorClass: "bg-tool-excel-pdf", href: "/excel-to-pdf" },
      { title: "HTML to PDF", description: "Convert web pages to PDF documents", icon: Globe, colorClass: "bg-tool-html-pdf", href: "/html-to-pdf" },
    ],
  },
  {
    label: "Convert from PDF",
    tools: [
      { title: "PDF to JPG", description: "Extract images from your PDF files", icon: ImageOff, colorClass: "bg-tool-pdf-jpg", href: "/pdf-to-jpg" },
      { title: "PDF to Word", description: "Convert PDF files to editable DOCX", icon: FileOutput, colorClass: "bg-tool-pdf-word", href: "/pdf-to-word" },
      { title: "PDF to PowerPoint", description: "Convert PDF to PPTX presentations", icon: Presentation, colorClass: "bg-tool-pdf-ppt", href: "/pdf-to-ppt" },
      { title: "PDF to Excel", description: "Convert PDF tables to Excel spreadsheets", icon: Table, colorClass: "bg-tool-pdf-excel", href: "/pdf-to-excel" },
      { title: "PDF to PDF/A", description: "Convert PDF to archival PDF/A format", icon: FileCheck, colorClass: "bg-tool-pdf-pdfa", href: "/pdf-to-pdfa" },
    ],
  },
  {
    label: "Edit PDF",
    tools: [
      { title: "Rotate PDF", description: "Rotate pages to the correct orientation", icon: RotateCw, colorClass: "bg-tool-rotate", href: "/rotate-pdf" },
      { title: "Add Page Numbers", description: "Number every page of your PDF", icon: Hash, colorClass: "bg-tool-page-numbers", href: "/add-page-numbers" },
      { title: "Add Watermark", description: "Stamp text or images on your PDFs", icon: Droplets, colorClass: "bg-tool-watermark", href: "/add-watermark" },
      { title: "Crop PDF", description: "Trim margins from your PDF pages", icon: Crop, colorClass: "bg-tool-crop", href: "/crop-pdf" },
      { title: "Edit PDF", description: "Edit text and images in your PDF", icon: Edit, colorClass: "bg-tool-edit", href: "/edit-pdf" },
    ],
  },
  {
    label: "PDF Security",
    tools: [
      { title: "Unlock PDF", description: "Remove password protection from PDFs", icon: Unlock, colorClass: "bg-tool-unlock", href: "/unlock-pdf" },
      { title: "Protect PDF", description: "Encrypt your PDFs with a password", icon: Lock, colorClass: "bg-tool-protect", href: "/protect-pdf" },
      { title: "Sign PDF", description: "Draw your signature on a PDF", icon: PenTool, colorClass: "bg-tool-sign", href: "/sign-pdf" },
      { title: "Redact PDF", description: "Black out sensitive information", icon: EyeOff, colorClass: "bg-tool-redact", href: "/redact-pdf" },
      { title: "Compare PDF", description: "Compare two PDFs side by side", icon: GitCompare, colorClass: "bg-tool-compare", href: "/compare-pdf" },
    ],
  },
];

const ToolGrid = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  let globalIndex = 0;

  // Add keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Ctrl+K (Windows/Linux) or Cmd+K (Mac)
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Filter categories and tools based on search query
  const filteredCategories = categories.map(category => ({
    ...category,
    tools: category.tools.filter(tool =>
      tool.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.description.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(category => category.tools.length > 0);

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
        
        {/* Search Bar */}
        <div className="mb-12 flex justify-center">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              type="text"
              placeholder="Search tools..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-16 bg-background"
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
              <span className="text-xs">⌘</span>K
            </kbd>
          </div>
        </div>
        <div className="space-y-16">
          {filteredCategories.map((category) => (
            <div key={category.label}>
              <h3 className="font-display text-xl font-semibold text-foreground mb-6">{category.label}</h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {category.tools.map((tool) => {
                  const delay = 0.03 * globalIndex++;
                  return <ToolCard key={tool.title} {...tool} delay={delay} />;
                })}
              </div>
            </div>
          ))}
        </div>
        
        {/* No results message */}
        {searchQuery && filteredCategories.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No tools found matching "{searchQuery}"</p>
          </div>
        )}
      </div>
    </section>
  );
};

export default ToolGrid;
