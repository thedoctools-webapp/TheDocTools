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
    ],
  },
  {
    label: "Optimize PDF",
    tools: [
      { title: "Compress PDF", description: "Reduce file size without losing quality", icon: Minimize2, colorClass: "bg-tool-compress", href: "/compress-pdf", tags: ["compress", "reduce", "size", "optimize", "pdf"], isPopular: true },
      { title: "Optimize PDF", description: "Optimize PDF for fast web viewing", icon: Zap, colorClass: "bg-tool-optimize", href: "/optimize-pdf", tags: ["optimize", "web", "fast", "pdf"] },
      { title: "Repair PDF", description: "Fix broken or corrupted PDF files", icon: Wrench, colorClass: "bg-tool-repair", href: "/repair-pdf", tags: ["repair", "fix", "broken", "corrupted", "pdf"] },
      { title: "OCR PDF", description: "Make scanned PDFs searchable with OCR", icon: ScanText, colorClass: "bg-tool-ocr", href: "/ocr-pdf", tags: ["ocr", "scan", "text", "recognize", "searchable", "pdf"] },
    ],
  },
  {
    label: "Convert to PDF",
    tools: [
      { title: "JPG to PDF", description: "Transform images into PDF documents", icon: Image, colorClass: "bg-tool-jpg-pdf", href: "/jpg-to-pdf", tags: ["jpg", "image", "convert", "pdf"], isPopular: true },
      { title: "Word to PDF", description: "Convert Word documents to PDF format", icon: FileInput, colorClass: "bg-tool-word-pdf", href: "/word-to-pdf", tags: ["word", "docx", "convert", "pdf"], isPopular: true },
      { title: "PowerPoint to PDF", description: "Convert PPTX presentations to PDF", icon: Presentation, colorClass: "bg-tool-ppt-pdf", href: "/ppt-to-pdf", tags: ["powerpoint", "pptx", "presentation", "convert", "pdf"] },
      { title: "Excel to PDF", description: "Convert spreadsheets to PDF format", icon: Table, colorClass: "bg-tool-excel-pdf", href: "/excel-to-pdf", tags: ["excel", "xlsx", "spreadsheet", "convert", "pdf"] },
      { title: "HTML to PDF", description: "Convert web pages to PDF documents", icon: Globe, colorClass: "bg-tool-html-pdf", href: "/html-to-pdf", tags: ["html", "web", "webpage", "convert", "pdf"] },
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
    ],
  },
  {
    label: "Image Tools",
    tools: [
      { title: "Image Converter", description: "Convert between JPG, PNG, WEBP, GIF & more", icon: Repeat, colorClass: "bg-tool-image-convert", href: "/image-converter", tags: ["image", "convert", "jpg", "png", "webp", "gif"], isPopular: true },
      { title: "Image Resizer", description: "Resize for Instagram, YouTube, Twitter & more", icon: Move, colorClass: "bg-tool-image-resize", href: "/image-resizer", tags: ["image", "resize", "instagram", "youtube", "social"] },
      { title: "Remove Background", description: "Cut out subject from photo instantly", icon: Eraser, colorClass: "bg-tool-remove-bg", href: "/remove-background", tags: ["remove", "background", "cutout", "image"], isPopular: true },
      { title: "Add Text to Photo", description: "Add captions, quotes & text overlays", icon: Type, colorClass: "bg-tool-add-text", href: "/add-text-to-photo", tags: ["text", "caption", "overlay", "photo", "image"] },
      { title: "Photo Collage", description: "Combine photos into grid layouts", icon: Grid3X3, colorClass: "bg-tool-collage", href: "/photo-collage", tags: ["collage", "grid", "combine", "photo", "image"] },
      { title: "Instagram Story Maker", description: "Design 1080×1920 stories with templates", icon: Instagram, colorClass: "bg-tool-story-maker", href: "/instagram-story-maker", tags: ["instagram", "story", "social", "template", "image"], isNew: true },
    ],
  },
  {
    label: "Beginner Tools",
    tools: [
      { title: "Counter App", description: "Increment, decrement, reset with persistence", icon: CounterIcon, colorClass: "bg-emerald-500", href: "/counter", tags: ["counter", "increment", "utility"] },
      { title: "Todo List", description: "Add, delete, edit, mark complete tasks", icon: CheckSquare, colorClass: "bg-blue-500", href: "/todo-list", tags: ["todo", "tasks", "checklist", "productivity"] },
      { title: "Calculator", description: "Arithmetic operations with history", icon: Calculator, colorClass: "bg-orange-500", href: "/calculator", tags: ["calculator", "math", "arithmetic", "utility"] },
      { title: "Stopwatch", description: "Start, pause, reset with lap times", icon: Timer, colorClass: "bg-red-500", href: "/stopwatch", tags: ["stopwatch", "timer", "lap", "utility"] },
      { title: "Digital Clock", description: "Live time and date display", icon: Clock, colorClass: "bg-indigo-500", href: "/digital-clock", tags: ["clock", "time", "date", "utility"] },
      { title: "Quote Generator", description: "Random inspirational quotes", icon: Quote, colorClass: "bg-purple-500", href: "/quote-generator", tags: ["quote", "inspiration", "random"] },
      { title: "BMI Calculator", description: "Calculate BMI with health category", icon: Activity, colorClass: "bg-green-500", href: "/bmi-calculator", tags: ["bmi", "health", "calculator", "fitness"] },
      { title: "Expense Tracker", description: "Track income/expenses with charts", icon: Wallet, colorClass: "bg-teal-500", href: "/expense-tracker", tags: ["expense", "income", "tracker", "finance"] },
      { title: "Image Gallery", description: "Search and filter image collection", icon: Images, colorClass: "bg-pink-500", href: "/image-gallery", tags: ["gallery", "images", "collection", "photos"] },
      { title: "Form Validator", description: "Real-time form validation demo", icon: FormInput, colorClass: "bg-cyan-500", href: "/form-validator", tags: ["form", "validation", "input", "demo"] },
      { title: "Notes App", description: "Create, edit, delete sticky notes", icon: StickyNote, colorClass: "bg-yellow-500", href: "/notes-app", tags: ["notes", "sticky", "write", "productivity"] },
      { title: "Quiz Tool", description: "Trivia questions with score tracking", icon: HelpCircle, colorClass: "bg-violet-500", href: "/quiz-tool", tags: ["quiz", "trivia", "score", "game"] },
      { title: "Unit Converter", description: "Length, weight, temperature conversions", icon: ArrowRightLeft, colorClass: "bg-sky-500", href: "/unit-converter", tags: ["unit", "converter", "length", "weight", "temperature"] },
      { title: "Password Generator", description: "Custom length, symbols, numbers", icon: Key, colorClass: "bg-rose-500", href: "/password-generator", tags: ["password", "generator", "security", "random"] },
      { title: "Habit Tracker", description: "Daily habit completion & streaks", icon: Target, colorClass: "bg-amber-500", href: "/habit-tracker", tags: ["habit", "tracker", "daily", "streak", "productivity"] },
    ],
  },
  {
    label: "Intermediate Tools",
    tools: [
      { title: "E-commerce Cart", description: "Product list, cart, checkout simulation", icon: ShoppingCart, colorClass: "bg-emerald-500", href: "/ecommerce-cart", tags: ["ecommerce", "cart", "checkout", "shop"], isNew: true },
      { title: "Blog CMS", description: "Create, edit, delete blog posts", icon: FileText, colorClass: "bg-blue-500", href: "/blog-cms", tags: ["blog", "cms", "posts", "content"] },
      { title: "Recipe Manager", description: "Organize recipes with categories", icon: ChefHat, colorClass: "bg-orange-500", href: "/recipe-manager", tags: ["recipe", "cook", "food", "organize"] },
      { title: "Music Player", description: "Audio playback with playlist controls", icon: Music, colorClass: "bg-purple-500", href: "/music-player", tags: ["music", "audio", "player", "playlist"] },
      { title: "Kanban Board", description: "Drag and drop task management", icon: Columns3, colorClass: "bg-indigo-500", href: "/kanban-board", tags: ["kanban", "board", "tasks", "drag", "productivity"] },
      { title: "Portfolio Builder", description: "Customizable portfolio sections", icon: Layout, colorClass: "bg-pink-500", href: "/portfolio-builder", tags: ["portfolio", "builder", "website", "showcase"] },
      { title: "Fitness Tracker", description: "Track workouts, sets, reps, calories", icon: Dumbbell, colorClass: "bg-red-500", href: "/fitness-tracker", tags: ["fitness", "workout", "exercise", "health"] },
      { title: "Job Tracker", description: "Track job applications & statuses", icon: Briefcase, colorClass: "bg-cyan-500", href: "/job-tracker", tags: ["job", "application", "career", "tracker"] },
      { title: "Photo Editor", description: "Brightness, contrast, grayscale filters", icon: ImageIcon, colorClass: "bg-violet-500", href: "/photo-editor", tags: ["photo", "editor", "filter", "brightness", "image"] },
      { title: "Survey Creator", description: "Create surveys and view results", icon: ClipboardList, colorClass: "bg-teal-500", href: "/survey-creator", tags: ["survey", "poll", "questions", "results"] },
      { title: "E-learning Dashboard", description: "Course progress tracker", icon: GraduationCap, colorClass: "bg-emerald-500", href: "/elearning-dashboard", tags: ["elearning", "course", "education", "progress"] },
      { title: "File Organizer", description: "Folders, tags, drag-to-organize", icon: FolderOpen, colorClass: "bg-amber-500", href: "/file-organizer", tags: ["file", "organizer", "folders", "tags"] },
      { title: "Knowledge Base", description: "Nested notes with search", icon: BookMarked, colorClass: "bg-indigo-500", href: "/knowledge-base", tags: ["knowledge", "wiki", "notes", "search"] },
      { title: "Budget Planner", description: "Monthly budgeting with limits", icon: PiggyBank, colorClass: "bg-green-500", href: "/budget-planner", tags: ["budget", "planner", "finance", "money"] },
      { title: "Poll / Voting", description: "Create polls, vote, live results", icon: Vote, colorClass: "bg-purple-500", href: "/poll-voting", tags: ["poll", "voting", "survey", "results"], isNew: true },
    ],
  },
];

export const allTools = categories.flatMap((category) => category.tools);

export const filterCategories = [
  { label: "All Tools", value: "all" },
  { label: "PDF Tools", value: "pdf", match: ["Organize PDF", "Optimize PDF", "Edit PDF", "PDF Security"] },
  { label: "Convert", value: "convert", match: ["Convert to PDF", "Convert from PDF"] },
  { label: "Image Tools", value: "image", match: ["Image Tools"] },
  { label: "Utilities", value: "utilities", match: ["Beginner Tools"] },
  { label: "Productivity", value: "productivity", match: ["Intermediate Tools"] },
];
