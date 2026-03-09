import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Suspense, lazy } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";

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
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Profile = lazy(() => import("./pages/Profile"));
const TeamManagement = lazy(() => import("./pages/admin/TeamManagement"));
const WorkspaceSettings = lazy(() => import("./pages/admin/WorkspaceSettings"));
const Analytics = lazy(() => import("./pages/admin/Analytics"));
const Docs = lazy(() => import("./pages/Docs"));
const Blog = lazy(() => import("./pages/Blog"));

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
              <Route path="/image-converter" element={<ImageConverter />} />
              <Route path="/image-resizer" element={<ImageResizer />} />
              <Route path="/remove-background" element={<RemoveBackground />} />
              <Route path="/add-text-to-photo" element={<AddTextToPhoto />} />
              <Route path="/photo-collage" element={<PhotoCollage />} />
              <Route path="/instagram-story-maker" element={<InstagramStoryMaker />} />
              {/* SaaS pages */}
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              {/* Protected routes */}
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
              <Route path="/team" element={<ProtectedRoute><TeamManagement /></ProtectedRoute>} />
              <Route path="/workspace-settings" element={<ProtectedRoute><WorkspaceSettings /></ProtectedRoute>} />
              <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
              <Route path="/docs" element={<Docs />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
