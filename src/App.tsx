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
