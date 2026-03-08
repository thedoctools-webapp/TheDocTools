import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import MergePdf from "./pages/MergePdf";
import SplitPdf from "./pages/SplitPdf";
import CompressPdf from "./pages/CompressPdf";
import RotatePdf from "./pages/RotatePdf";
import PdfToWord from "./pages/PdfToWord";
import WordToPdf from "./pages/WordToPdf";
import JpgToPdf from "./pages/JpgToPdf";
import PdfToJpg from "./pages/PdfToJpg";
import AddWatermark from "./pages/AddWatermark";
import ProtectPdf from "./pages/ProtectPdf";
import UnlockPdf from "./pages/UnlockPdf";
import OcrPdf from "./pages/OcrPdf";
import OrganizePages from "./pages/OrganizePages";
import RemovePages from "./pages/RemovePages";
import ExtractPages from "./pages/ExtractPages";
import AddPageNumbers from "./pages/AddPageNumbers";
import CropPdf from "./pages/CropPdf";
import SignPdf from "./pages/SignPdf";
import RedactPdf from "./pages/RedactPdf";
import OptimizePdf from "./pages/OptimizePdf";
import RepairPdf from "./pages/RepairPdf";
import PdfToPdfa from "./pages/PdfToPdfa";
import PptToPdf from "./pages/PptToPdf";
import ExcelToPdf from "./pages/ExcelToPdf";
import HtmlToPdf from "./pages/HtmlToPdf";
import PdfToPpt from "./pages/PdfToPpt";
import PdfToExcel from "./pages/PdfToExcel";
import EditPdf from "./pages/EditPdf";
import ComparePdf from "./pages/ComparePdf";
import ScanToPdf from "./pages/ScanToPdf";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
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
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
