// Maps each document kind to the tools that can act on it.
// Route paths match existing tool routes in App.tsx.
import type { DocKind } from "./canvasStore";
import {
  FileText, Scissors, Combine, Minimize2, RotateCw, Image as ImageIcon,
  Eraser, PenTool, Shield, Unlock, Highlighter, FileSearch, Layers,
  Type as TypeIcon, Table2, FileImage,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface RailAction {
  label: string;
  href: string;
  icon: LucideIcon;
  hint?: string;
}

const PDF_ACTIONS: RailAction[] = [
  { label: "Merge", href: "/merge-pdf", icon: Combine, hint: "Combine with another PDF" },
  { label: "Split", href: "/split-pdf", icon: Scissors },
  { label: "Compress", href: "/compress-pdf", icon: Minimize2 },
  { label: "Rotate", href: "/rotate-pdf", icon: RotateCw },
  { label: "To Word", href: "/pdf-to-word", icon: FileText },
  { label: "To JPG", href: "/pdf-to-jpg", icon: FileImage },
  { label: "OCR", href: "/ocr-pdf", icon: FileSearch },
  { label: "Sign", href: "/sign-pdf", icon: PenTool },
  { label: "Protect", href: "/protect-pdf", icon: Shield },
  { label: "Unlock", href: "/unlock-pdf", icon: Unlock },
  { label: "Redact", href: "/redact-pdf", icon: Eraser },
  { label: "Highlight", href: "/highlight-pdf", icon: Highlighter },
  { label: "Organize pages", href: "/organize-pages", icon: Layers },
];

const IMAGE_ACTIONS: RailAction[] = [
  { label: "Compress", href: "/image-compressor", icon: Minimize2 },
  { label: "Convert", href: "/image-converter", icon: FileImage },
  { label: "Resize", href: "/image-resizer", icon: ImageIcon },
  { label: "Remove background", href: "/remove-background", icon: Eraser },
  { label: "Add text", href: "/add-text-to-photo", icon: TypeIcon },
  { label: "Rotate", href: "/image-rotator", icon: RotateCw },
];

const TEXT_ACTIONS: RailAction[] = [
  { label: "Word count", href: "/word-counter", icon: TypeIcon },
  { label: "Case convert", href: "/case-converter", icon: TypeIcon },
  { label: "Remove duplicates", href: "/remove-duplicate-lines", icon: Layers },
];

const SPREADSHEET_ACTIONS: RailAction[] = [
  { label: "Excel to CSV", href: "/excel-to-csv", icon: Table2 },
  { label: "CSV to Excel", href: "/csv-to-excel", icon: Table2 },
  { label: "Excel to JSON", href: "/excel-to-json", icon: Table2 },
];

export function actionsFor(kind: DocKind): RailAction[] {
  switch (kind) {
    case "pdf": return PDF_ACTIONS;
    case "image": return IMAGE_ACTIONS;
    case "text": return TEXT_ACTIONS;
    case "spreadsheet": return SPREADSHEET_ACTIONS;
    default: return [];
  }
}
