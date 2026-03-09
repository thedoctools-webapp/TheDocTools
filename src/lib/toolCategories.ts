import {
  Combine, Scissors, Minimize2, FileOutput, FileInput,
  Image, ImageOff, RotateCw, Droplets, Lock, Unlock, ScanText, LayoutGrid,
  Trash2, FileCheck, Hash, Crop, PenTool, EyeOff, Zap, Wrench,
  Presentation, Table, Globe, Edit, GitCompare, Camera, Repeat,
  Move, Eraser, Type, Grid3X3, Instagram, LucideIcon,
  // Beginner tool icons
  Hash as CounterIcon, CheckSquare, Calculator, Timer, Clock, Quote, Activity,
  Wallet, Images, FormInput, StickyNote, HelpCircle, ArrowRightLeft, Key, Target,
  // Intermediate tool icons
  ShoppingCart, FileText, ChefHat, Music, Columns3, Layout, Dumbbell, Briefcase,
  ImageIcon, ClipboardList, GraduationCap, FolderOpen, BookMarked, PiggyBank, Vote,
} from "lucide-react";

export interface ToolDef {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  href: string;
}

export interface ToolCategory {
  label: string;
  tools: ToolDef[];
}

export const categories: ToolCategory[] = [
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
  {
    label: "Image Tools",
    tools: [
      { title: "Image Converter", description: "Convert between JPG, PNG, WEBP, GIF & more", icon: Repeat, colorClass: "bg-tool-image-convert", href: "/image-converter" },
      { title: "Image Resizer", description: "Resize for Instagram, YouTube, Twitter & more", icon: Move, colorClass: "bg-tool-image-resize", href: "/image-resizer" },
      { title: "Remove Background", description: "Cut out subject from photo instantly", icon: Eraser, colorClass: "bg-tool-remove-bg", href: "/remove-background" },
      { title: "Add Text to Photo", description: "Add captions, quotes & text overlays", icon: Type, colorClass: "bg-tool-add-text", href: "/add-text-to-photo" },
      { title: "Photo Collage", description: "Combine photos into grid layouts", icon: Grid3X3, colorClass: "bg-tool-collage", href: "/photo-collage" },
      { title: "Instagram Story Maker", description: "Design 1080×1920 stories with templates", icon: Instagram, colorClass: "bg-tool-story-maker", href: "/instagram-story-maker" },
    ],
  },
  {
    label: "Beginner Tools",
    tools: [
      { title: "Counter App", description: "Increment, decrement, reset with persistence", icon: CounterIcon, colorClass: "bg-emerald-500", href: "/counter" },
      { title: "Todo List", description: "Add, delete, edit, mark complete tasks", icon: CheckSquare, colorClass: "bg-blue-500", href: "/todo-list" },
      { title: "Calculator", description: "Arithmetic operations with history", icon: Calculator, colorClass: "bg-orange-500", href: "/calculator" },
      { title: "Stopwatch", description: "Start, pause, reset with lap times", icon: Timer, colorClass: "bg-red-500", href: "/stopwatch" },
      { title: "Digital Clock", description: "Live time and date display", icon: Clock, colorClass: "bg-indigo-500", href: "/digital-clock" },
      { title: "Quote Generator", description: "Random inspirational quotes", icon: Quote, colorClass: "bg-purple-500", href: "/quote-generator" },
      { title: "BMI Calculator", description: "Calculate BMI with health category", icon: Activity, colorClass: "bg-green-500", href: "/bmi-calculator" },
      { title: "Expense Tracker", description: "Track income/expenses with charts", icon: Wallet, colorClass: "bg-teal-500", href: "/expense-tracker" },
      { title: "Image Gallery", description: "Search and filter image collection", icon: Images, colorClass: "bg-pink-500", href: "/image-gallery" },
      { title: "Form Validator", description: "Real-time form validation demo", icon: FormInput, colorClass: "bg-cyan-500", href: "/form-validator" },
      { title: "Notes App", description: "Create, edit, delete sticky notes", icon: StickyNote, colorClass: "bg-yellow-500", href: "/notes-app" },
      { title: "Quiz Tool", description: "Trivia questions with score tracking", icon: HelpCircle, colorClass: "bg-violet-500", href: "/quiz-tool" },
      { title: "Unit Converter", description: "Length, weight, temperature conversions", icon: ArrowRightLeft, colorClass: "bg-sky-500", href: "/unit-converter" },
      { title: "Password Generator", description: "Custom length, symbols, numbers", icon: Key, colorClass: "bg-rose-500", href: "/password-generator" },
      { title: "Habit Tracker", description: "Daily habit completion & streaks", icon: Target, colorClass: "bg-amber-500", href: "/habit-tracker" },
    ],
  },
  {
    label: "Intermediate Tools",
    tools: [
      { title: "E-commerce Cart", description: "Product list, cart, checkout simulation", icon: ShoppingCart, colorClass: "bg-emerald-500", href: "/ecommerce-cart" },
      { title: "Blog CMS", description: "Create, edit, delete blog posts", icon: FileText, colorClass: "bg-blue-500", href: "/blog-cms" },
      { title: "Recipe Manager", description: "Organize recipes with categories", icon: ChefHat, colorClass: "bg-orange-500", href: "/recipe-manager" },
      { title: "Music Player", description: "Audio playback with playlist controls", icon: Music, colorClass: "bg-purple-500", href: "/music-player" },
      { title: "Kanban Board", description: "Drag and drop task management", icon: Columns3, colorClass: "bg-indigo-500", href: "/kanban-board" },
      { title: "Portfolio Builder", description: "Customizable portfolio sections", icon: Layout, colorClass: "bg-pink-500", href: "/portfolio-builder" },
      { title: "Fitness Tracker", description: "Track workouts, sets, reps, calories", icon: Dumbbell, colorClass: "bg-red-500", href: "/fitness-tracker" },
      { title: "Job Tracker", description: "Track job applications & statuses", icon: Briefcase, colorClass: "bg-cyan-500", href: "/job-tracker" },
      { title: "Photo Editor", description: "Brightness, contrast, grayscale filters", icon: ImageIcon, colorClass: "bg-violet-500", href: "/photo-editor" },
      { title: "Survey Creator", description: "Create surveys and view results", icon: ClipboardList, colorClass: "bg-teal-500", href: "/survey-creator" },
      { title: "E-learning Dashboard", description: "Course progress tracker", icon: GraduationCap, colorClass: "bg-emerald-500", href: "/elearning-dashboard" },
      { title: "File Organizer", description: "Folders, tags, drag-to-organize", icon: FolderOpen, colorClass: "bg-amber-500", href: "/file-organizer" },
      { title: "Knowledge Base", description: "Nested notes with search", icon: BookMarked, colorClass: "bg-indigo-500", href: "/knowledge-base" },
      { title: "Budget Planner", description: "Monthly budgeting with limits", icon: PiggyBank, colorClass: "bg-green-500", href: "/budget-planner" },
      { title: "Poll / Voting", description: "Create polls, vote, live results", icon: Vote, colorClass: "bg-purple-500", href: "/poll-voting" },
    ],
  },
];

export const allTools = categories.flatMap((category) => category.tools);
