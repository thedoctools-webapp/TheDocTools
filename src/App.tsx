import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Suspense, lazy } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminRoute from "@/components/AdminRoute";

// Eager load the main page
import Index from "./pages/Index";

// Lazy load all other pages
const NotFound = lazy(() => import("./pages/NotFound"));
const MergePdf = lazy(() => import("./pages/MergePdf"));
const SplitPdf = lazy(() => import("./pages/SplitPdf"));
const CompressPdf = lazy(() => import("./pages/CompressPdf"));
const RotatePdf = lazy(() => import("./pages/RotatePdf"));
const PdfToWord = lazy(() => import("./pages/PdfToWord"));
const WordToPdf = lazy(() => import("./pages/WordToPdf"));
const JpgToPdf = lazy(() => import("./pages/JpgToPdf"));
const PdfToJpg = lazy(() => import("./pages/PdfToJpg"));
const AddWatermark = lazy(() => import("./pages/AddWatermark"));
const ProtectPdf = lazy(() => import("./pages/ProtectPdf"));
const UnlockPdf = lazy(() => import("./pages/UnlockPdf"));
const OcrPdf = lazy(() => import("./pages/OcrPdf"));
const OrganizePages = lazy(() => import("./pages/OrganizePages"));
const RemovePages = lazy(() => import("./pages/RemovePages"));
const ExtractPages = lazy(() => import("./pages/ExtractPages"));
const AddPageNumbers = lazy(() => import("./pages/AddPageNumbers"));
const CropPdf = lazy(() => import("./pages/CropPdf"));
const SignPdf = lazy(() => import("./pages/SignPdf"));
const RedactPdf = lazy(() => import("./pages/RedactPdf"));
const OptimizePdf = lazy(() => import("./pages/OptimizePdf"));
const RepairPdf = lazy(() => import("./pages/RepairPdf"));
const PdfToPdfa = lazy(() => import("./pages/PdfToPdfa"));
const PptToPdf = lazy(() => import("./pages/PptToPdf"));
const ExcelToPdf = lazy(() => import("./pages/ExcelToPdf"));
const HtmlToPdf = lazy(() => import("./pages/HtmlToPdf"));
const PdfToPpt = lazy(() => import("./pages/PdfToPpt"));
const PdfToExcel = lazy(() => import("./pages/PdfToExcel"));
const EditPdf = lazy(() => import("./pages/EditPdf"));
const ComparePdf = lazy(() => import("./pages/ComparePdf"));
const ScanToPdf = lazy(() => import("./pages/ScanToPdf"));
const ImageConverter = lazy(() => import("./pages/ImageConverter"));
const ImageResizer = lazy(() => import("./pages/ImageResizer"));
const RemoveBackground = lazy(() => import("./pages/RemoveBackground"));
const AddTextToPhoto = lazy(() => import("./pages/AddTextToPhoto"));
const PhotoCollage = lazy(() => import("./pages/PhotoCollage"));
const InstagramStoryMaker = lazy(() => import("./pages/InstagramStoryMaker"));

// SaaS pages
const Pricing = lazy(() => import("./pages/Pricing"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Profile = lazy(() => import("./pages/Profile"));
const Docs = lazy(() => import("./pages/Docs"));
const Blog = lazy(() => import("./pages/Blog"));

// Dashboard pages
const DashboardOverview = lazy(() => import("./pages/dashboard/DashboardOverview"));
const FilesManagement = lazy(() => import("./pages/dashboard/FilesManagement"));
const ToolsManagement = lazy(() => import("./pages/dashboard/ToolsManagement"));
const UsersManagement = lazy(() => import("./pages/dashboard/UsersManagement"));
const TeamDashboard = lazy(() => import("./pages/dashboard/TeamDashboard"));
const ApiManagement = lazy(() => import("./pages/dashboard/ApiManagement"));
const BillingPage = lazy(() => import("./pages/dashboard/BillingPage"));
const EnhancedAnalytics = lazy(() => import("./pages/dashboard/EnhancedAnalytics"));
const SystemMonitoring = lazy(() => import("./pages/dashboard/SystemMonitoring"));
const DashboardSettings = lazy(() => import("./pages/dashboard/DashboardSettings"));

// Legacy admin pages
const AdminPanel = lazy(() => import("./pages/admin/AdminPanel"));

// Beginner Tools
const CounterApp = lazy(() => import("./pages/tools/beginner/CounterApp"));
const TodoList = lazy(() => import("./pages/tools/beginner/TodoList"));
const CalculatorTool = lazy(() => import("./pages/tools/beginner/Calculator"));
const Stopwatch = lazy(() => import("./pages/tools/beginner/Stopwatch"));
const DigitalClock = lazy(() => import("./pages/tools/beginner/DigitalClock"));
const QuoteGenerator = lazy(() => import("./pages/tools/beginner/QuoteGenerator"));
const BmiCalculator = lazy(() => import("./pages/tools/beginner/BmiCalculator"));
const ExpenseTracker = lazy(() => import("./pages/tools/beginner/ExpenseTracker"));
const ImageGallery = lazy(() => import("./pages/tools/beginner/ImageGallery"));
const FormValidator = lazy(() => import("./pages/tools/beginner/FormValidator"));
const NotesApp = lazy(() => import("./pages/tools/beginner/NotesApp"));
const QuizTool = lazy(() => import("./pages/tools/beginner/QuizTool"));
const UnitConverter = lazy(() => import("./pages/tools/beginner/UnitConverter"));
const PasswordGenerator = lazy(() => import("./pages/tools/beginner/PasswordGenerator"));
const HabitTracker = lazy(() => import("./pages/tools/beginner/HabitTracker"));

// Intermediate Tools
const EcommerceCart = lazy(() => import("./pages/tools/intermediate/EcommerceCart"));
const BlogCms = lazy(() => import("./pages/tools/intermediate/BlogCms"));
const RecipeManager = lazy(() => import("./pages/tools/intermediate/RecipeManager"));
const MusicPlayer = lazy(() => import("./pages/tools/intermediate/MusicPlayer"));
const KanbanBoard = lazy(() => import("./pages/tools/intermediate/KanbanBoard"));
const PortfolioBuilder = lazy(() => import("./pages/tools/intermediate/PortfolioBuilder"));
const FitnessTracker = lazy(() => import("./pages/tools/intermediate/FitnessTracker"));
const JobTracker = lazy(() => import("./pages/tools/intermediate/JobTracker"));
const PhotoEditor = lazy(() => import("./pages/tools/intermediate/PhotoEditor"));
const SurveyCreator = lazy(() => import("./pages/tools/intermediate/SurveyCreator"));
const ElearningDashboard = lazy(() => import("./pages/tools/intermediate/ElearningDashboard"));
const FileOrganizer = lazy(() => import("./pages/tools/intermediate/FileOrganizer"));
const KnowledgeBase = lazy(() => import("./pages/tools/intermediate/KnowledgeBase"));
const BudgetPlanner = lazy(() => import("./pages/tools/intermediate/BudgetPlanner"));
const PollVoting = lazy(() => import("./pages/tools/intermediate/PollVoting"));

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<PageSkeleton />}>
            <Routes>
              <Route path="/" element={<Index />} />
              {/* PDF Tools */}
              <Route path="/merge-pdf" element={<MergePdf />} />
              <Route path="/split-pdf" element={<SplitPdf />} />
              <Route path="/compress-pdf" element={<CompressPdf />} />
              <Route path="/rotate-pdf" element={<RotatePdf />} />
              <Route path="/pdf-to-word" element={<PdfToWord />} />
              <Route path="/word-to-pdf" element={<WordToPdf />} />
              <Route path="/jpg-to-pdf" element={<JpgToPdf />} />
              <Route path="/pdf-to-jpg" element={<PdfToJpg />} />
              <Route path="/add-watermark" element={<AddWatermark />} />
              <Route path="/protect-pdf" element={<ProtectPdf />} />
              <Route path="/unlock-pdf" element={<UnlockPdf />} />
              <Route path="/ocr-pdf" element={<OcrPdf />} />
              <Route path="/organize-pages" element={<OrganizePages />} />
              <Route path="/remove-pages" element={<RemovePages />} />
              <Route path="/extract-pages" element={<ExtractPages />} />
              <Route path="/add-page-numbers" element={<AddPageNumbers />} />
              <Route path="/crop-pdf" element={<CropPdf />} />
              <Route path="/sign-pdf" element={<SignPdf />} />
              <Route path="/redact-pdf" element={<RedactPdf />} />
              <Route path="/optimize-pdf" element={<OptimizePdf />} />
              <Route path="/repair-pdf" element={<RepairPdf />} />
              <Route path="/pdf-to-pdfa" element={<PdfToPdfa />} />
              <Route path="/ppt-to-pdf" element={<PptToPdf />} />
              <Route path="/excel-to-pdf" element={<ExcelToPdf />} />
              <Route path="/html-to-pdf" element={<HtmlToPdf />} />
              <Route path="/pdf-to-ppt" element={<PdfToPpt />} />
              <Route path="/pdf-to-excel" element={<PdfToExcel />} />
              <Route path="/edit-pdf" element={<EditPdf />} />
              <Route path="/compare-pdf" element={<ComparePdf />} />
              <Route path="/scan-to-pdf" element={<ScanToPdf />} />
              {/* Image Tools */}
              <Route path="/image-converter" element={<ImageConverter />} />
              <Route path="/image-resizer" element={<ImageResizer />} />
              <Route path="/remove-background" element={<RemoveBackground />} />
              <Route path="/add-text-to-photo" element={<AddTextToPhoto />} />
              <Route path="/photo-collage" element={<PhotoCollage />} />
              <Route path="/instagram-story-maker" element={<InstagramStoryMaker />} />
              {/* Beginner Tools */}
              <Route path="/counter" element={<CounterApp />} />
              <Route path="/todo-list" element={<TodoList />} />
              <Route path="/calculator" element={<CalculatorTool />} />
              <Route path="/stopwatch" element={<Stopwatch />} />
              <Route path="/digital-clock" element={<DigitalClock />} />
              <Route path="/quote-generator" element={<QuoteGenerator />} />
              <Route path="/bmi-calculator" element={<BmiCalculator />} />
              <Route path="/expense-tracker" element={<ExpenseTracker />} />
              <Route path="/image-gallery" element={<ImageGallery />} />
              <Route path="/form-validator" element={<FormValidator />} />
              <Route path="/notes-app" element={<NotesApp />} />
              <Route path="/quiz-tool" element={<QuizTool />} />
              <Route path="/unit-converter" element={<UnitConverter />} />
              <Route path="/password-generator" element={<PasswordGenerator />} />
              <Route path="/habit-tracker" element={<HabitTracker />} />
              {/* Intermediate Tools */}
              <Route path="/ecommerce-cart" element={<EcommerceCart />} />
              <Route path="/blog-cms" element={<BlogCms />} />
              <Route path="/recipe-manager" element={<RecipeManager />} />
              <Route path="/music-player" element={<MusicPlayer />} />
              <Route path="/kanban-board" element={<KanbanBoard />} />
              <Route path="/portfolio-builder" element={<PortfolioBuilder />} />
              <Route path="/fitness-tracker" element={<FitnessTracker />} />
              <Route path="/job-tracker" element={<JobTracker />} />
              <Route path="/photo-editor" element={<PhotoEditor />} />
              <Route path="/survey-creator" element={<SurveyCreator />} />
              <Route path="/elearning-dashboard" element={<ElearningDashboard />} />
              <Route path="/file-organizer" element={<FileOrganizer />} />
              <Route path="/knowledge-base" element={<KnowledgeBase />} />
              <Route path="/budget-planner" element={<BudgetPlanner />} />
              <Route path="/poll-voting" element={<PollVoting />} />
              {/* Auth pages */}
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/docs" element={<Docs />} />
              <Route path="/blog" element={<Blog />} />
              {/* Protected Dashboard routes */}
              <Route path="/dashboard" element={<ProtectedRoute><DashboardOverview /></ProtectedRoute>} />
              <Route path="/dashboard/files" element={<ProtectedRoute><FilesManagement /></ProtectedRoute>} />
              <Route path="/dashboard/analytics" element={<ProtectedRoute><EnhancedAnalytics /></ProtectedRoute>} />
              <Route path="/dashboard/api" element={<ProtectedRoute><ApiManagement /></ProtectedRoute>} />
              <Route path="/dashboard/billing" element={<ProtectedRoute><BillingPage /></ProtectedRoute>} />
              <Route path="/dashboard/settings" element={<ProtectedRoute><DashboardSettings /></ProtectedRoute>} />
              <Route path="/dashboard/team" element={<ProtectedRoute><TeamDashboard /></ProtectedRoute>} />
              {/* Admin-only dashboard routes */}
              <Route path="/dashboard/tools" element={<AdminRoute><ToolsManagement /></AdminRoute>} />
              <Route path="/dashboard/users" element={<AdminRoute><UsersManagement /></AdminRoute>} />
              <Route path="/dashboard/system" element={<AdminRoute><SystemMonitoring /></AdminRoute>} />
              {/* Legacy */}
              <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
              <Route path="/admin" element={<AdminRoute><AdminPanel /></AdminRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
