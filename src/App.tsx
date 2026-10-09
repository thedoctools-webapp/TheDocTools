import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Suspense, lazy } from "react";
import RouteSkeleton from "@/components/RouteSkeleton";
import { AuthProvider } from "@/contexts/AuthContext";
import { TenantProvider } from "@/contexts/TenantContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminRoute from "@/components/AdminRoute";
import SeoOverrides from "@/components/SeoOverrides";
import RedirectGate from "@/components/RedirectGate";
const CategoryHub = lazy(() => import("./pages/hubs/CategoryHub"));
const SubcategoryHub = lazy(() => import("./pages/hubs/SubcategoryHub"));
const WorkflowsIndex = lazy(() => import("./pages/hubs/WorkflowsIndex"));
const WorkflowHub = lazy(() => import("./pages/hubs/WorkflowHub"));
const CanonicalToolRedirect = lazy(() => import("./pages/hubs/CanonicalToolRedirect"));
import SkipToContent from "@/components/SkipToContent";
import RouteAnnouncer from "@/components/a11y/RouteAnnouncer";
import BackgroundTaskAnnouncer from "@/components/a11y/BackgroundTaskAnnouncer";
import ShortcutsOverlay from "@/components/ShortcutsOverlay";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import DiagnosticsOverlay from "@/components/diagnostics/DiagnosticsOverlay";
import RouteErrorBoundary from "@/components/RouteErrorBoundary";
import SchemaDriftBanner from "@/components/SchemaDriftBanner";
import MobileBottomBar from "@/components/MobileBottomBar";
import GlobalCommandPalette from "@/components/GlobalCommandPalette";
const AdminDebug = lazy(() => import("./pages/admin/AdminDebug"));

// Shared dashboard shell + role-scoped pages (permission-driven)
import RequirePermission from "@/components/app/RequirePermission";
const DashLayout = lazy(() => import("./pages/dash/DashLayout"));
const DashOverview = lazy(() => import("./pages/dash/Overview"));
const DashFavorites = lazy(() => import("./pages/dash/Favorites"));
const DashRecent = lazy(() => import("./pages/dash/Recent"));
const DashPlans = lazy(() => import("./pages/dash/Plans"));
const DashAccount = lazy(() => import("./pages/dash/Account"));
const DashCanvas = lazy(() => import("./pages/dash/CanvasSessions"));
const DashPersonas = lazy(() => import("./pages/dash/content/Personas"));
const ToolContentLibrary = lazy(() => import("./pages/dash/content/ToolContentLibrary"));
const ContentQueue = lazy(() => import("./pages/dash/content/ContentQueue"));
const SeoOverview = lazy(() => import("./pages/dash/seo/SeoOverview"));
const MetaEditor = lazy(() => import("./pages/dash/seo/MetaEditor"));
const SitemapManager = lazy(() => import("./pages/dash/seo/Sitemap"));
const SeoRedirects = lazy(() => import("./pages/dash/seo/Redirects"));
const SeoKeywords = lazy(() => import("./pages/dash/seo/Keywords"));
const DashAdminUsers = lazy(() => import("./pages/dash/admin/AdminUsers"));
const DashAdminBilling = lazy(() => import("./pages/dash/admin/AdminBilling"));
const DashAdminAnalytics = lazy(() => import("./pages/dash/admin/AdminAnalytics"));
const DashAdminAudit = lazy(() => import("./pages/dash/admin/AdminAudit"));
const DashAdminRoadmap = lazy(() => import("./pages/dash/admin/AdminRoadmap"));
const AccountRecovery = lazy(() => import("./pages/settings/AccountRecovery"));
const DashAdminFlags = lazy(() => import("./pages/dash/admin/AdminFlags"));
const DashAdminCompliance = lazy(() => import("./pages/dash/admin/AdminCompliance"));
const DashAdminSettings = lazy(() => import("./pages/dash/admin/AdminSettings"));
const BlogPage = lazy(() => import("./pages/dash/Simple").then((m) => ({ default: m.BlogPage })));
const MediaPage = lazy(() => import("./pages/dash/Simple").then((m) => ({ default: m.MediaPage })));
const TeamPage = lazy(() => import("./pages/dash/Team"));
const SupportPage = lazy(() => import("./pages/dash/Support"));
const GrowthPage = lazy(() => import("./pages/dash/Growth"));
const DeveloperPage = lazy(() => import("./pages/dash/Developer"));
const ToolCatalogueLink = lazy(() =>
  import("./pages/dash/Simple").then((m) => ({ default: m.ToolCatalogueLink })),
);

// Eager load the main page
import Index from "./pages/Index";

// Lazy load all other pages
const NotFound = lazy(() => import("./pages/NotFound"));
const SharePage = lazy(() => import("./pages/SharePage"));
const ConvertPair = lazy(() => import("./pages/ConvertPair"));
const InviteAccept = lazy(() => import("./pages/InviteAccept"));
const Pipelines = lazy(() => import("./pages/Pipelines"));
const PipelineDetail = lazy(() => import("./pages/PipelineDetail"));
const WebhooksAdmin = lazy(() => import("./pages/admin/WebhooksAdmin"));
const WebhookPlatform = lazy(() => import("./pages/WebhookPlatform"));
const EnterpriseQuote = lazy(() => import("./pages/EnterpriseQuote"));
const QuotesAdmin = lazy(() => import("./pages/admin/QuotesAdmin"));
const PayoutsAdmin = lazy(() => import("./pages/admin/PayoutsAdmin"));
const CategoriesAdmin = lazy(() => import("./pages/admin/CategoriesAdmin"));
const CategoriesInsights = lazy(() => import("./pages/admin/CategoriesInsights"));
const SsoAdmin = lazy(() => import("./pages/admin/SsoAdmin"));
const TenantsAdmin = lazy(() => import("./pages/admin/TenantsAdmin"));
const DevelopersPortal = lazy(() => import("./pages/Developers"));
const OAuthApps = lazy(() => import("./pages/developer/OAuthApps"));
const OAuthAppAnalytics = lazy(() => import("./pages/developer/OAuthAppAnalytics"));
const SignInButtonGenerator = lazy(() => import("./pages/developer/SignInButtonGenerator"));
const LoginPlugins = lazy(() => import("./pages/developer/LoginPlugins"));
const ChromeExtensionAndEmbed = lazy(() => import("./pages/developer/ChromeExtensionAndEmbed"));
const EmbedDocs = lazy(() => import("./pages/EmbedDocs"));
const Dpa = lazy(() => import("./pages/Dpa"));
const SearchResults = lazy(() => import("./pages/SearchResults"));
const AllTools = lazy(() => import("./pages/AllTools"));
const DiscoverTools = lazy(() => import("./pages/DiscoverTools"));
const ToolCategoryPage = lazy(() => import("./pages/ToolCategoryPage"));
const Workspace = lazy(() => import("./pages/Workspace"));
const TeamSettings = lazy(() => import("./pages/TeamSettings"));
const InternalDesign = lazy(() => import("./pages/InternalDesign"));
const History = lazy(() => import("./pages/History"));
const Executions = lazy(() => import("./pages/Executions"));
const Trust = lazy(() => import("./pages/Trust"));
const StatusPage = lazy(() => import("./pages/Status"));
// Merge PDF now comes from the src/tools registry (see registryToolRoutes below).
import { toolRoutes } from "@/tools/registry";
const registryToolRoutes = toolRoutes.map((r) => ({ path: r.path, Component: lazy(r.load) }));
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
// Advanced PDF
const PdfPageSizeChanger = lazy(() => import("./pages/PdfPageSizeChanger"));
const AddHeaderFooter = lazy(() => import("./pages/AddHeaderFooter"));
const ExtractImagesPdf = lazy(() => import("./pages/ExtractImagesPdf"));
const FlattenPdf = lazy(() => import("./pages/FlattenPdf"));
const PdfMetadataEditor = lazy(() => import("./pages/PdfMetadataEditor"));
const AnnotatePdf = lazy(() => import("./pages/AnnotatePdf"));
// New PDF tools
const RemoveWatermarkPdf = lazy(() => import("./pages/RemoveWatermarkPdf"));
const ReplaceTextPdf = lazy(() => import("./pages/ReplaceTextPdf"));
const HighlightPdf = lazy(() => import("./pages/HighlightPdf"));
const FillPdfForms = lazy(() => import("./pages/FillPdfForms"));
const BatchPdfConverter = lazy(() => import("./pages/BatchPdfConverter"));
const BulkPdfCompression = lazy(() => import("./pages/BulkPdfCompression"));
const PdfBookmarkEditor = lazy(() => import("./pages/PdfBookmarkEditor"));
const AddPdfPermissions = lazy(() => import("./pages/AddPdfPermissions"));
const DigitalSignatureValidator = lazy(() => import("./pages/DigitalSignatureValidator"));
// Image Tools
const ImageConverter = lazy(() => import("./pages/ImageConverter"));
const ImageResizer = lazy(() => import("./pages/ImageResizer"));
const ImageUpscaler = lazy(() => import("./pages/ImageUpscaler"));
const RemoveBackground = lazy(() => import("./pages/RemoveBackground"));
const AddTextToPhoto = lazy(() => import("./pages/AddTextToPhoto"));
const PhotoCollage = lazy(() => import("./pages/PhotoCollage"));
const InstagramStoryMaker = lazy(() => import("./pages/InstagramStoryMaker"));
// Word Tools
const WordToHtml = lazy(() => import("./pages/WordToHtml"));
const WordToTxt = lazy(() => import("./pages/WordToTxt"));
const WordToJpg = lazy(() => import("./pages/WordToJpg"));
const WordToPng = lazy(() => import("./pages/WordToPng"));
const WordSplitter = lazy(() => import("./pages/WordSplitter"));
const WordPageExtractor = lazy(() => import("./pages/WordPageExtractor"));
const WordCompressor = lazy(() => import("./pages/WordCompressor"));
// Excel Tools
const ExcelToCsv = lazy(() => import("./pages/ExcelToCsv"));
const CsvToExcel = lazy(() => import("./pages/CsvToExcel"));
const ExcelToJson = lazy(() => import("./pages/ExcelToJson"));
const JsonToExcel = lazy(() => import("./pages/JsonToExcel"));
const ExcelSheetSplitter = lazy(() => import("./pages/ExcelSheetSplitter"));
const ExcelSheetMerger = lazy(() => import("./pages/ExcelSheetMerger"));
const ExcelFormulaExtractor = lazy(() => import("./pages/ExcelFormulaExtractor"));
// Text Tools
const TextToSpeech = lazy(() => import("./pages/TextToSpeech"));
const SpeechToText = lazy(() => import("./pages/SpeechToText"));
const WordCounter = lazy(() => import("./pages/WordCounter"));
const CaseConverter = lazy(() => import("./pages/CaseConverter"));
const RemoveDuplicateLines = lazy(() => import("./pages/RemoveDuplicateLines"));
// PowerPoint Tools
const PptToImages = lazy(() => import("./pages/PptToImages"));
const PptSplitter = lazy(() => import("./pages/PptSplitter"));
const PptCompressor = lazy(() => import("./pages/PptCompressor"));

// Image Conversion Tools
const PngToJpg = lazy(() => import("./pages/PngToJpg"));
const JpgToPng = lazy(() => import("./pages/JpgToPng"));
const WebpToJpg = lazy(() => import("./pages/WebpToJpg"));
const WebpToPng = lazy(() => import("./pages/WebpToPng"));
const JpgToWebp = lazy(() => import("./pages/JpgToWebp"));
const PngToWebp = lazy(() => import("./pages/PngToWebp"));
const HeicToJpg = lazy(() => import("./pages/HeicToJpg"));
const HeicToPng = lazy(() => import("./pages/HeicToPng"));
const GifToJpg = lazy(() => import("./pages/GifToJpg"));
const SvgToPng = lazy(() => import("./pages/SvgToPng"));
const SvgToJpg = lazy(() => import("./pages/SvgToJpg"));
const BmpToPng = lazy(() => import("./pages/BmpToPng"));

// Image Editing Tools
const ImageCropper = lazy(() => import("./pages/ImageCropper"));
const ImageRotator = lazy(() => import("./pages/ImageRotator"));
const ImageFlipper = lazy(() => import("./pages/ImageFlipper"));
const BlurImage = lazy(() => import("./pages/BlurImage"));
const SharpenImage = lazy(() => import("./pages/SharpenImage"));
const AdjustBrightness = lazy(() => import("./pages/AdjustBrightness"));
const AdjustContrast = lazy(() => import("./pages/AdjustContrast"));
const ImageSaturation = lazy(() => import("./pages/ImageSaturation"));
const ImageBorder = lazy(() => import("./pages/ImageBorder"));
const ImageFilters = lazy(() => import("./pages/ImageFilters"));
const ImageBackgroundBlur = lazy(() => import("./pages/ImageBackgroundBlur"));
const ImagePixelate = lazy(() => import("./pages/ImagePixelate"));
// Image Optimization Tools
const ImageCompressor = lazy(() => import("./pages/ImageCompressor"));
const JpgCompressor = lazy(() => import("./pages/JpgCompressor"));
const PngCompressor = lazy(() => import("./pages/PngCompressor"));
const WebpCompressor = lazy(() => import("./pages/WebpCompressor"));
const ImageMetadataViewer = lazy(() => import("./pages/ImageMetadataViewer"));
const RemoveImageMetadata = lazy(() => import("./pages/RemoveImageMetadata"));
// Image Utility Tools
const ImageColorPalette = lazy(() => import("./pages/ImageColorPalette"));
const ImageFormatDetector = lazy(() => import("./pages/ImageFormatDetector"));
const ImageDpiChecker = lazy(() => import("./pages/ImageDpiChecker"));
// Developer Tools
const JsonFormatter = lazy(() => import("./pages/developer/JsonFormatter"));
const JsonValidator = lazy(() => import("./pages/developer/JsonValidator"));
const JsonMinifier = lazy(() => import("./pages/developer/JsonMinifier"));
const JsonToCsvDev = lazy(() => import("./pages/developer/JsonToCsv"));
const JsonToXml = lazy(() => import("./pages/developer/JsonToXml"));
const JsonToYaml = lazy(() => import("./pages/developer/JsonToYaml"));
const JsonToBase64Dev = lazy(() => import("./pages/developer/JsonToBase64"));
const Base64Encoder = lazy(() => import("./pages/developer/Base64Encoder"));
const Base64Decoder = lazy(() => import("./pages/developer/Base64Decoder"));
const UrlEncoderPage = lazy(() => import("./pages/developer/UrlEncoder"));
const UrlDecoderPage = lazy(() => import("./pages/developer/UrlDecoder"));
const HtmlEncoderPage = lazy(() => import("./pages/developer/HtmlEncoder"));
const HtmlDecoderPage = lazy(() => import("./pages/developer/HtmlDecoder"));
const HtmlBeautifier = lazy(() => import("./pages/developer/HtmlBeautifier"));
const CssBeautifier = lazy(() => import("./pages/developer/CssBeautifier"));
const JsBeautifier = lazy(() => import("./pages/developer/JsBeautifier"));
const HtmlMinifier = lazy(() => import("./pages/developer/HtmlMinifier"));
const CssMinifier = lazy(() => import("./pages/developer/CssMinifier"));
const JsMinifier = lazy(() => import("./pages/developer/JsMinifier"));
const Md5Generator = lazy(() => import("./pages/developer/Md5Generator"));
const Sha1GeneratorPage = lazy(() => import("./pages/developer/ShaGenerator").then(m => ({ default: m.Sha1Generator })));
const Sha256GeneratorPage = lazy(() => import("./pages/developer/ShaGenerator").then(m => ({ default: m.Sha256Generator })));
const Sha512GeneratorPage = lazy(() => import("./pages/developer/ShaGenerator").then(m => ({ default: m.Sha512Generator })));
const PasswordGenerator = lazy(() => import("./pages/developer/PasswordGenerator"));
const UuidGenerator = lazy(() => import("./pages/developer/UuidGenerator"));
const TextDiffChecker = lazy(() => import("./pages/developer/TextDiffChecker"));
const LineSorter = lazy(() => import("./pages/developer/LineSorter"));
const TextReverser = lazy(() => import("./pages/developer/TextReverser"));
const RegexTester = lazy(() => import("./pages/developer/RegexTester"));
const TimestampConverter = lazy(() => import("./pages/developer/TimestampConverter"));
const UnixTimeConverter = lazy(() => import("./pages/developer/UnixTimeConverter"));
const UrlParser = lazy(() => import("./pages/developer/UrlParser"));
const UserAgentParser = lazy(() => import("./pages/developer/UserAgentParser"));
const HttpHeaderParser = lazy(() => import("./pages/developer/HttpHeaderParser"));
const ColorCodeConverter = lazy(() => import("./pages/developer/ColorCodeConverter"));
const LoremIpsumGenerator = lazy(() => import("./pages/developer/LoremIpsumGenerator"));
const RandomStringGenerator = lazy(() => import("./pages/developer/RandomStringGenerator"));
// New Developer Tools
const HttpStatusLookup = lazy(() => import("./pages/developer/HttpStatusLookup"));
const MimeTypeFinder = lazy(() => import("./pages/developer/MimeTypeFinder"));
const CssUnitConverter = lazy(() => import("./pages/developer/CssUnitConverter"));
const JsObfuscator = lazy(() => import("./pages/developer/JsObfuscator"));
const JsDeobfuscator = lazy(() => import("./pages/developer/JsDeobfuscator"));
// Image Effects
const ImageColorInverter = lazy(() => import("./pages/image/ImageColorInverter"));
const ImageEdgeDetector = lazy(() => import("./pages/image/ImageEdgeDetector"));
const ImageTransparencyChecker = lazy(() => import("./pages/image/ImageTransparencyChecker"));
const ImageWatermarkPreviewer = lazy(() => import("./pages/image/ImageWatermarkPreviewer"));
// CSV & Data Tools
const CsvDuplicateRemover = lazy(() => import("./pages/data/CsvDuplicateRemover"));
const CsvColumnSorter = lazy(() => import("./pages/data/CsvColumnSorter"));
const CsvColumnFilter = lazy(() => import("./pages/data/CsvColumnFilter"));
const CsvRowCounter = lazy(() => import("./pages/data/CsvRowCounter"));
const JsonKeyExtractor = lazy(() => import("./pages/data/JsonKeyExtractor"));
const JsonFlatten = lazy(() => import("./pages/data/JsonFlatten"));
const JsonToQueryString = lazy(() => import("./pages/data/JsonToQueryString"));
const XmlToJsonPage = lazy(() => import("./pages/data/XmlToJson"));
const YamlToJsonPage = lazy(() => import("./pages/data/YamlToJson"));
const LogFileFormatter = lazy(() => import("./pages/data/LogFileFormatter"));
// Text Conversion
const TextToMorse = lazy(() => import("./pages/text/TextToMorse"));
const MorseToText = lazy(() => import("./pages/text/MorseToText"));
const TextPrefixSuffix = lazy(() => import("./pages/text/TextPrefixSuffix"));
const RemovePunctuation = lazy(() => import("./pages/text/RemovePunctuation"));
const TextToSlug = lazy(() => import("./pages/text/TextToSlug"));
const TextColumnFormatter = lazy(() => import("./pages/text/TextColumnFormatter"));
const TextWrap = lazy(() => import("./pages/text/TextWrap"));
const TextEncodingDetector = lazy(() => import("./pages/text/TextEncodingDetector"));
// Security Tools
const HmacGenerator = lazy(() => import("./pages/security/HmacGenerator"));
const ChecksumValidator = lazy(() => import("./pages/security/ChecksumValidator"));
const FileIntegrityChecker = lazy(() => import("./pages/security/FileIntegrityChecker"));
const XorEncrypt = lazy(() => import("./pages/security/XorEncrypt"));
// Design Tools
const SvgPathEditor = lazy(() => import("./pages/design/SvgPathEditor"));
const CssClipPathGenerator = lazy(() => import("./pages/design/CssClipPathGenerator"));
const FaviconPreview = lazy(() => import("./pages/design/FaviconPreview"));
// PDF Viewer Tools
const PdfBlankPageRemover = lazy(() => import("./pages/PdfBlankPageRemover"));
// New PDF Tools (47-tool expansion)
const PdfToPng = lazy(() => import("./pages/pdf/PdfToPng"));
const PngToPdf = lazy(() => import("./pages/pdf/PngToPdf"));
const AddImageToPdf = lazy(() => import("./pages/pdf/AddImageToPdf"));
const AddBackgroundPdf = lazy(() => import("./pages/pdf/AddBackgroundPdf"));
const RemoveBackgroundPdf = lazy(() => import("./pages/pdf/RemoveBackgroundPdf"));
const AddShapesToPdf = lazy(() => import("./pages/pdf/AddShapesToPdf"));
const DuplicatePdfPages = lazy(() => import("./pages/pdf/DuplicatePdfPages"));
const InsertPagePdf = lazy(() => import("./pages/pdf/InsertPagePdf"));
const ReplacePdfPage = lazy(() => import("./pages/pdf/ReplacePdfPage"));
const SplitPdfBySize = lazy(() => import("./pages/pdf/SplitPdfBySize"));
const UnderlinePdfText = lazy(() => import("./pages/pdf/UnderlinePdfText"));
const StrikethroughPdfText = lazy(() => import("./pages/pdf/StrikethroughPdfText"));
const DrawOnPdf = lazy(() => import("./pages/pdf/DrawOnPdf"));
const AddArrowsPdf = lazy(() => import("./pages/pdf/AddArrowsPdf"));
const PdfMarkupTool = lazy(() => import("./pages/pdf/PdfMarkupTool"));
const PdfPageCounter = lazy(() => import("./pages/pdf/PdfPageCounter"));
const PdfWordCounter = lazy(() => import("./pages/pdf/PdfWordCounter"));
const PdfFileSizeChecker = lazy(() => import("./pages/pdf/PdfFileSizeChecker"));
const PdfPageSizeChecker = lazy(() => import("./pages/pdf/PdfPageSizeChecker"));
const OptimizePdfPrinting = lazy(() => import("./pages/pdf/OptimizePdfPrinting"));
const RemoveUnusedObjects = lazy(() => import("./pages/pdf/RemoveUnusedObjects"));
const CompressImagesPdf = lazy(() => import("./pages/pdf/CompressImagesPdf"));
const ReducePdfResolution = lazy(() => import("./pages/pdf/ReducePdfResolution"));
const CleanPdf = lazy(() => import("./pages/pdf/CleanPdf"));
const RemoveHiddenData = lazy(() => import("./pages/pdf/RemoveHiddenData"));
const ExtractPdfFormData = lazy(() => import("./pages/pdf/ExtractPdfFormData"));
const PdfThumbnailGenerator = lazy(() => import("./pages/pdf/PdfThumbnailGenerator"));
const EmailToPdf = lazy(() => import("./pages/pdf/EmailToPdf"));
const PdfBookletCreator = lazy(() => import("./pages/pdf/PdfBookletCreator"));
const BatchPdfRenamer = lazy(() => import("./pages/pdf/BatchPdfRenamer"));
const PdfBookmarkExtractor = lazy(() => import("./pages/pdf/PdfBookmarkExtractor"));
const SecurePdfSharing = lazy(() => import("./pages/pdf/SecurePdfSharing"));
const RemovePdfRestrictions = lazy(() => import("./pages/pdf/RemovePdfRestrictions"));
const CreateFillablePdf = lazy(() => import("./pages/pdf/CreateFillablePdf"));
// Playground (Category 1: CSS & Design)
const FlexboxPlayground = lazy(() => import("./pages/playground/FlexboxPlayground"));
const CssGridGenerator = lazy(() => import("./pages/playground/CssGridGenerator"));
const BezierEasingVisualizer = lazy(() => import("./pages/playground/BezierEasingVisualizer"));
const ColorBlindnessSimulator = lazy(() => import("./pages/playground/ColorBlindnessSimulator"));
const ScrollbarStyler = lazy(() => import("./pages/playground/ScrollbarStyler"));
const FontPairingVisualizer = lazy(() => import("./pages/playground/FontPairingVisualizer"));
const CssFilterGenerator = lazy(() => import("./pages/playground/CssFilterGenerator"));
const TintShadeGenerator = lazy(() => import("./pages/playground/TintShadeGenerator"));
const ColorHarmonyGenerator = lazy(() => import("./pages/playground/ColorHarmonyGenerator"));
const NthChildVisualizer = lazy(() => import("./pages/playground/NthChildVisualizer"));
const KeyframeTimeline = lazy(() => import("./pages/playground/KeyframeTimeline"));
const CssResetGenerator = lazy(() => import("./pages/playground/CssResetGenerator"));
const WcagColorPair = lazy(() => import("./pages/playground/WcagColorPair"));
const SvgPolygonGenerator = lazy(() => import("./pages/playground/SvgPolygonGenerator"));
const CssAnimationGenerator = lazy(() => import("./pages/playground/CssAnimationGenerator"));
const GlassmorphismGenerator = lazy(() => import("./pages/playground/GlassmorphismGenerator"));
const NeumorphismGenerator = lazy(() => import("./pages/playground/NeumorphismGenerator"));
const ColorAccessibilityChecker = lazy(() => import("./pages/playground/ColorAccessibilityChecker"));
// Productivity Tools
const QrCodeGenerator = lazy(() => import("./pages/productivity/QrCodeGenerator"));
const BarcodeGenerator = lazy(() => import("./pages/productivity/BarcodeGenerator"));
const RandomNumberGenerator = lazy(() => import("./pages/productivity/RandomNumberGenerator"));
const RandomColorGenerator = lazy(() => import("./pages/productivity/RandomColorGenerator"));
const RandomPasswordList = lazy(() => import("./pages/productivity/RandomPasswordList"));
const UnitConverter = lazy(() => import("./pages/productivity/UnitConverter"));
const LengthConverter = lazy(() => import("./pages/productivity/LengthConverter"));
const WeightConverter = lazy(() => import("./pages/productivity/WeightConverter"));
const TemperatureConverter = lazy(() => import("./pages/productivity/TemperatureConverter"));
const AreaConverter = lazy(() => import("./pages/productivity/AreaConverter"));
const SpeedConverter = lazy(() => import("./pages/productivity/SpeedConverter"));
const TimeConverter = lazy(() => import("./pages/productivity/TimeConverter"));
const DataStorageConverter = lazy(() => import("./pages/productivity/DataStorageConverter"));
const CurrencyConverter = lazy(() => import("./pages/productivity/CurrencyConverter"));
const PercentageCalculator = lazy(() => import("./pages/productivity/PercentageCalculator"));
const AgeCalculator = lazy(() => import("./pages/productivity/AgeCalculator"));
const DateDifferenceCalculator = lazy(() => import("./pages/productivity/DateDifferenceCalculator"));
const TimeDurationCalculator = lazy(() => import("./pages/productivity/TimeDurationCalculator"));
const LoanCalculator = lazy(() => import("./pages/productivity/LoanCalculator"));
const BmiCalculator = lazy(() => import("./pages/productivity/BmiCalculator"));
const DiscountCalculator = lazy(() => import("./pages/productivity/DiscountCalculator"));
const TipCalculator = lazy(() => import("./pages/productivity/TipCalculator"));
const ScientificCalculator = lazy(() => import("./pages/productivity/ScientificCalculator"));
const AverageCalculator = lazy(() => import("./pages/productivity/AverageCalculator"));
const CharacterCounter = lazy(() => import("./pages/productivity/CharacterCounter"));
const SentenceCounter = lazy(() => import("./pages/productivity/SentenceCounter"));
const TextSorter = lazy(() => import("./pages/productivity/TextSorter"));
const RemoveExtraSpaces = lazy(() => import("./pages/productivity/RemoveExtraSpaces"));
const RemoveDuplicateWords = lazy(() => import("./pages/productivity/RemoveDuplicateWords"));
const TextRepeater = lazy(() => import("./pages/productivity/TextRepeater"));
const TextToList = lazy(() => import("./pages/productivity/TextToList"));
const ListToText = lazy(() => import("./pages/productivity/ListToText"));
const GradientGenerator = lazy(() => import("./pages/productivity/GradientGenerator"));
const CssShadowGenerator = lazy(() => import("./pages/productivity/CssShadowGenerator"));
const BorderRadiusGenerator = lazy(() => import("./pages/productivity/BorderRadiusGenerator"));
const MarkdownToHtml = lazy(() => import("./pages/productivity/MarkdownToHtml"));
const HtmlToMarkdown = lazy(() => import("./pages/productivity/HtmlToMarkdown"));
const EmojiPicker = lazy(() => import("./pages/productivity/EmojiPicker"));
const TimeZoneConverter = lazy(() => import("./pages/productivity/TimeZoneConverter"));
const UuidValidator = lazy(() => import("./pages/productivity/UuidValidator"));
const ColorPaletteGenerator = lazy(() => import("./pages/productivity/ColorPaletteGenerator"));
// SaaS pages
const Pricing = lazy(() => import("./pages/Pricing"));

const Login = lazy(() => import("./pages/Login"));
const OAuthConsent = lazy(() => import("./pages/OAuthConsent"));
const OAuthAuthorize = lazy(() => import("./pages/OAuthAuthorize"));
const ConnectedApps = lazy(() => import("./pages/ConnectedApps"));
const OAuthEvents = lazy(() => import("./pages/OAuthEvents"));
const OAuthDevice = lazy(() => import("./pages/OAuthDevice"));
const AdminOAuthSigningKeys = lazy(() => import("./pages/admin/AdminOAuthSigningKeys"));
const Checkout = lazy(() => import("./pages/Checkout"));
const CustomerPortal = lazy(() => import("./pages/CustomerPortal"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Profile = lazy(() => import("./pages/Profile"));
const MyReviews = lazy(() => import("./pages/MyReviews"));
const MyHub = lazy(() => import("./pages/MyHub"));
const MyBookmarks = lazy(() => import("./pages/MyBookmarks"));
const MyInstalls = lazy(() => import("./pages/MyInstalls"));
const Notifications = lazy(() => import("./pages/Notifications"));
const PublicProfile = lazy(() => import("./pages/PublicProfile"));
const ApiKeys = lazy(() => import("./pages/ApiKeys"));
const AiUsage = lazy(() => import("./pages/settings/AiUsage"));
const WorkspaceBilling = lazy(() => import("./pages/WorkspaceBilling"));
const Docs = lazy(() => import("./pages/Docs"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));

const AiSummarize = lazy(() => import("./pages/ai/AiSummarize"));
const Community = lazy(() => import("./pages/community/Community"));
const CommunityThread = lazy(() => import("./pages/community/ThreadDetail"));
const CommunityLeaderboard = lazy(() => import("./pages/community/Leaderboard"));
const Marketplace = lazy(() => import("./pages/marketplace/Marketplace"));
const MarketplaceListing = lazy(() => import("./pages/marketplace/ListingDetail"));
const MyListings = lazy(() => import("./pages/MyListings"));
const ContactSales = lazy(() => import("./pages/marketing/ContactSales"));
const AdminEnterprise = lazy(() => import("./pages/admin/AdminEnterprise"));
const Developers = lazy(() => import("./pages/developer/Developers"));
const DeveloperEarnings = lazy(() => import("./pages/developer/DeveloperEarnings"));
const AdminPerformance = lazy(() => import("./pages/admin/AdminPerformance"));


// Legacy admin pages
const AdminPanel = lazy(() => import("./pages/admin/AdminPanel"));
const AdminCms = lazy(() => import("./pages/admin/AdminCms"));
const AdminModeration = lazy(() => import("./pages/admin/AdminModeration"));
const AdminChangelog = lazy(() => import("./pages/admin/AdminChangelog"));
const AdminOpenApi = lazy(() => import("./pages/admin/AdminOpenApi"));
const AdminBlogCalendar = lazy(() => import("./pages/admin/AdminBlogCalendar"));
const Referral = lazy(() => import("./pages/Referral"));
const AdminGrowth = lazy(() => import("./pages/admin/AdminGrowth"));
const AdminOAuthApps = lazy(() => import("./pages/admin/AdminOAuthApps"));
const AdminOAuthAnalytics = lazy(() => import("./pages/admin/AdminOAuthAnalytics"));
const AdminEnterpriseSso = lazy(() => import("./pages/admin/AdminEnterpriseSso"));
const AdminAuditExport = lazy(() => import("./pages/admin/AdminAuditExport"));
const Passkeys = lazy(() => import("./pages/Passkeys"));
const TwoFactor = lazy(() => import("./pages/settings/TwoFactor"));
const ShortLink = lazy(() => import("./pages/ShortLink"));
const OnPremise = lazy(() => import("./pages/enterprise/OnPremise"));
const NewsletterConfirm = lazy(() => import("./pages/NewsletterConfirm"));
const AdminAiModels = lazy(() => import("./pages/admin/AdminAiModels"));
const AdminAiPrompts = lazy(() => import("./pages/admin/AdminAiPrompts"));
const AdminAiRouting = lazy(() => import("./pages/admin/AdminAiRouting"));
const AdminAiBudgets = lazy(() => import("./pages/admin/AdminAiBudgets"));
const AdminAiExperiments = lazy(() => import("./pages/admin/AdminAiExperiments"));
const AdminAiEvaluations = lazy(() => import("./pages/admin/AdminAiEvaluations"));
const AdminAiKnowledge = lazy(() => import("./pages/admin/AdminAiKnowledge"));
const AdminAiAgents = lazy(() => import("./pages/admin/AdminAiAgents"));
const AdminAiMcp = lazy(() => import("./pages/admin/AdminAiMcp"));
const AdminAiApprovals = lazy(() => import("./pages/admin/AdminAiApprovals"));
const AdminAiSchedules = lazy(() => import("./pages/admin/AdminAiSchedules"));
const AdminAiObservability = lazy(() => import("./pages/admin/AdminAiObservability"));
const AdminErrorGroups = lazy(() => import("./pages/admin/AdminErrorGroups"));
const AdminErrorInspector = lazy(() => import("./pages/admin/AdminErrorInspector"));
const AdminAiMemory = lazy(() => import("./pages/admin/AdminAiMemory"));
const AdminAiCosts = lazy(() => import("./pages/admin/AdminAiCosts"));
const AdminAlertWebhooks = lazy(() => import("./pages/admin/AdminAlertWebhooks"));
const AdminShareAnalytics = lazy(() => import("./pages/admin/AdminShareAnalytics"));
const AdminFileQuotas = lazy(() => import("./pages/admin/AdminFileQuotas"));
const Agents = lazy(() => import("./pages/Agents"));
const ContentHealth = lazy(() => import("./pages/admin/ContentHealth"));
const AdminDlq = lazy(() => import("./pages/admin/AdminDlq"));
const AdminNotifications = lazy(() => import("./pages/admin/AdminNotifications"));
const Credits = lazy(() => import("./pages/Credits"));
const Billing = lazy(() => import("./pages/Billing"));
const NotificationSettings = lazy(() => import("./pages/NotificationSettings"));
const Assistant = lazy(() => import("./pages/Assistant"));
const AdminConsole = lazy(() => import("./pages/admin/AdminConsole"));
const OrgMembers = lazy(() => import("./pages/OrgMembers"));
const MarketplaceModeration = lazy(() => import("./pages/admin/MarketplaceModeration"));
const FeatureFlagsAdmin = lazy(() => import("./pages/admin/FeatureFlagsAdmin"));
const AdminExecutionEngine = lazy(() => import("./pages/admin/AdminExecutionEngine"));
const AuditLogsAdmin = lazy(() => import("./pages/admin/AuditLogsAdmin"));
const BugReports = lazy(() => import("./pages/BugReports"));
const BugReportsAdmin = lazy(() => import("./pages/admin/BugReportsAdmin"));
const FeatureRequests = lazy(() => import("./pages/FeatureRequests"));
const NewsletterSignup = lazy(() => import("./pages/NewsletterSignup"));
const DsrRequests = lazy(() => import("./pages/DsrRequests"));
const DsrVerify = lazy(() => import("./pages/DsrVerify"));
const AdminCompliance = lazy(() => import("./pages/admin/AdminCompliance"));
const AdminDr = lazy(() => import("./pages/admin/AdminDr"));
const ForumModeration = lazy(() => import("./pages/admin/ForumModeration"));
const ModerationAuditLog = lazy(() => import("./pages/admin/ModerationAuditLog"));
const DirectoryLayout = lazy(() => import("./pages/admin/directory/DirectoryLayout"));
const DirectoryOrgsList = lazy(() => import("./pages/admin/directory/OrgsList"));
const DirectoryOrgOverview = lazy(() => import("./pages/admin/directory/OrgOverview"));
const DirectoryMembers = lazy(() => import("./pages/admin/directory/MembersPage"));
const DirectoryWorkspaces = lazy(() => import("./pages/admin/directory/WorkspacesPage"));
const DirectoryTeams = lazy(() => import("./pages/admin/directory/TeamsPage"));
const DirectoryDepartments = lazy(() => import("./pages/admin/directory/DepartmentsPage"));
const DirectoryInvitations = lazy(() => import("./pages/admin/directory/InvitationsPage"));
const DirectoryAudit = lazy(() => import("./pages/admin/directory/AuditPage"));
const DirectoryScim = lazy(() => import("./pages/admin/directory/ScimPage"));
const DirectoryWebhooks = lazy(() => import("./pages/admin/directory/WebhooksPage"));
const AuthzAdmin = lazy(() => import("./pages/admin/authz/AuthzPage"));
const AdminToolCatalog = lazy(() => import("./pages/admin/AdminToolCatalog"));
const TeamManagement = lazy(() => import("./pages/admin/TeamManagement"));
const WorkspaceSettings = lazy(() => import("./pages/admin/WorkspaceSettings"));
const AdminToolPlatform = lazy(() => import("./pages/admin/AdminToolPlatform"));
const AdminToolAiOps = lazy(() => import("./pages/admin/AdminToolAiOps"));
const AdminRatingModeration = lazy(() => import("./pages/admin/AdminRatingModeration"));
const AdminMarketplace = lazy(() => import("./pages/admin/AdminMarketplace"));
const DeveloperPayouts = lazy(() => import("./pages/developers/DeveloperPayouts"));
const DeveloperOnboarding = lazy(() => import("./pages/developers/DeveloperOnboarding"));
const AdminDeveloperApplications = lazy(() => import("./pages/admin/AdminDeveloperApplications"));
const AdminCuration = lazy(() => import("./pages/admin/AdminCuration"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));
const AdminEventTracking = lazy(() => import("./pages/admin/AdminEventTracking"));
const InvitationAccept = lazy(() => import("./pages/InvitationAccept"));
const AdminSre = lazy(() => import("./pages/admin/AdminSre"));
const AdminSecurity = lazy(() => import("./pages/admin/AdminSecurity"));
const AdminFinOps = lazy(() => import("./pages/admin/AdminFinOps"));
const AdminExperiments = lazy(() => import("./pages/admin/AdminExperiments"));
const AdminWebVitals = lazy(() => import("./pages/admin/AdminWebVitals"));
const AdminI18n = lazy(() => import("./pages/admin/AdminI18n"));
const AdminSearch = lazy(() => import("./pages/admin/AdminSearch"));
const AdminWorkflows = lazy(() => import("./pages/admin/AdminWorkflows"));
const AdminAiWorkflows = lazy(() => import("./pages/admin/AdminAiWorkflows"));
const WorkflowInbox = lazy(() => import("./pages/WorkflowInbox"));
const SearchPage = lazy(() => import("./pages/Search"));
const PublicStatusPage = lazy(() => import("./pages/StatusPage"));


// Expansion tools - lazy imports
const PdfFontExtractor = lazy(() => import("./pages/pdf/PdfFontExtractor"));
const PdfLinkExtractor = lazy(() => import("./pages/pdf/PdfLinkExtractor"));
const PdfAccessibilityChecker = lazy(() => import("./pages/pdf/PdfAccessibilityChecker"));
const PdfStructureViewer = lazy(() => import("./pages/pdf/PdfStructureViewer"));
const PdfPageShuffle = lazy(() => import("./pages/pdf/PdfPageShuffle"));
const ImageHistogram = lazy(() => import("./pages/image/ImageHistogram"));
const ImageChannelSplitter = lazy(() => import("./pages/image/ImageChannelSplitter"));
const ImageGamma = lazy(() => import("./pages/image/ImageGamma"));
const ImageThreshold = lazy(() => import("./pages/image/ImageThreshold"));
const ImagePosterize = lazy(() => import("./pages/image/ImagePosterize"));
const ImageColorQuantizer = lazy(() => import("./pages/image/ImageColorQuantizer"));
const ImageOrientationFixer = lazy(() => import("./pages/image/ImageOrientationFixer"));
const MetaTagAnalyzer = lazy(() => import("./pages/seo/MetaTagAnalyzer"));
const KeywordDensityAnalyzer = lazy(() => import("./pages/seo/KeywordDensityAnalyzer"));
const SerpPreview = lazy(() => import("./pages/seo/SerpPreview"));
const RobotsTxtTester = lazy(() => import("./pages/seo/RobotsTxtTester"));
const HtmlSitemapGenerator = lazy(() => import("./pages/seo/HtmlSitemapGenerator"));
const CssAnalyzer = lazy(() => import("./pages/seo/CssAnalyzer"));
const JsDependencyAnalyzer = lazy(() => import("./pages/seo/JsDependencyAnalyzer"));
const PageSpeedEstimator = lazy(() => import("./pages/seo/PageSpeedEstimator"));
const Base58Encoder = lazy(() => import("./pages/security/Base58Encoder"));
const Base58Decoder = lazy(() => import("./pages/security/Base58Decoder"));
const HexTextConverter = lazy(() => import("./pages/security/HexTextConverter"));
const BinaryTextConverter = lazy(() => import("./pages/security/BinaryTextConverter"));
const JwtExpiryChecker = lazy(() => import("./pages/security/JwtExpiryChecker"));
const SaltGenerator = lazy(() => import("./pages/security/SaltGenerator"));
const SecureTokenGenerator = lazy(() => import("./pages/security/SecureTokenGenerator"));
const PasswordStrengthAnalyzer = lazy(() => import("./pages/security/PasswordStrengthAnalyzer"));
const JsonToTable = lazy(() => import("./pages/data/JsonToTable"));
const CsvToXml = lazy(() => import("./pages/data/CsvToXml"));
const XmlToCsv = lazy(() => import("./pages/data/XmlToCsv"));
const YamlValidator = lazy(() => import("./pages/data/YamlValidator"));
const XmlFormatter = lazy(() => import("./pages/data/XmlFormatter"));
const XmlMinifier = lazy(() => import("./pages/data/XmlMinifier"));
const CsvFormatter = lazy(() => import("./pages/data/CsvFormatter"));
const TsvConverter = lazy(() => import("./pages/data/TsvConverter"));
const CompoundInterestCalc = lazy(() => import("./pages/productivity/CompoundInterestCalculator"));
const EmiCalc = lazy(() => import("./pages/productivity/EmiCalculator"));
const MortgageCalc = lazy(() => import("./pages/productivity/MortgageCalculator"));
const RoiCalc = lazy(() => import("./pages/productivity/RoiCalculator"));
const ProfitMarginCalc = lazy(() => import("./pages/productivity/ProfitMarginCalculator"));
const BreakEvenCalc = lazy(() => import("./pages/productivity/BreakEvenCalculator"));
const SalesTaxCalc = lazy(() => import("./pages/productivity/SalesTaxCalculator"));
const FuelCostCalc = lazy(() => import("./pages/productivity/FuelCostCalculator"));
const CssGradientAnimator = lazy(() => import("./pages/design/CssGradientAnimator"));
const CssButtonGenerator = lazy(() => import("./pages/design/CssButtonGenerator"));
const CssLoaderGenerator = lazy(() => import("./pages/design/CssLoaderGenerator"));
const SvgBlobGenerator = lazy(() => import("./pages/design/SvgBlobGenerator"));
const SvgPatternGenerator = lazy(() => import("./pages/design/SvgPatternGenerator"));
const CssCardGenerator = lazy(() => import("./pages/design/CssCardGenerator"));
const ShadowLayerGenerator = lazy(() => import("./pages/design/ShadowLayerGenerator"));

// Advanced Developer (Category 2)
const JwtDecoder = lazy(() => import("./pages/developer/JwtDecoder"));
const SqlFormatter = lazy(() => import("./pages/developer/SqlFormatter"));
const SqlMinifier = lazy(() => import("./pages/developer/SqlMinifier"));
const GraphqlFormatter = lazy(() => import("./pages/developer/GraphqlFormatter"));
const CronExpressionParser = lazy(() => import("./pages/developer/CronExpressionParser"));
const SlugifyText = lazy(() => import("./pages/developer/SlugifyText"));
const QueryStringParser = lazy(() => import("./pages/developer/QueryStringParser"));
const QueryStringBuilder = lazy(() => import("./pages/developer/QueryStringBuilder"));
const EnvFileFormatter = lazy(() => import("./pages/developer/EnvFileFormatter"));
const EnvToJson = lazy(() => import("./pages/developer/EnvToJson"));
const MarkdownTableGenerator = lazy(() => import("./pages/developer/MarkdownTableGenerator"));
const CurlToFetch = lazy(() => import("./pages/developer/CurlToFetch"));
const HttpRequestBuilder = lazy(() => import("./pages/developer/HttpRequestBuilder"));
const UnicodeInspector = lazy(() => import("./pages/developer/UnicodeInspector"));
const UnicodeEscape = lazy(() => import("./pages/developer/UnicodeEscape"));
const UnicodeUnescape = lazy(() => import("./pages/developer/UnicodeUnescape"));
const StringEscape = lazy(() => import("./pages/developer/StringEscape"));
const StringUnescape = lazy(() => import("./pages/developer/StringUnescape"));
const IpAddressLookup = lazy(() => import("./pages/developer/IpAddressLookup"));
// Advanced Text & Content (Category 3)
const ReadingTimeCalculator = lazy(() => import("./pages/text/ReadingTimeCalculator"));
const KeywordExtractor = lazy(() => import("./pages/text/KeywordExtractor"));
const WordFrequencyAnalyzer = lazy(() => import("./pages/text/WordFrequencyAnalyzer"));
const PalindromeChecker = lazy(() => import("./pages/text/PalindromeChecker"));
const TextSimilarityChecker = lazy(() => import("./pages/text/TextSimilarityChecker"));
const SentenceComplexity = lazy(() => import("./pages/text/SentenceComplexity"));
const TextStatistics = lazy(() => import("./pages/text/TextStatistics"));
const MarkdownPreview = lazy(() => import("./pages/text/MarkdownPreview"));
const FindAndReplace = lazy(() => import("./pages/text/FindAndReplace"));
const ReverseWords = lazy(() => import("./pages/text/ReverseWords"));
const TitleCaseConverter = lazy(() => import("./pages/text/TitleCaseConverter"));
const CaesarCipher = lazy(() => import("./pages/text/CaesarCipher"));
const SyllableCounter = lazy(() => import("./pages/text/SyllableCounter"));

// Marketing pages
const About = lazy(() => import("./pages/marketing/About"));
const Contact = lazy(() => import("./pages/marketing/Contact"));
const Changelog = lazy(() => import("./pages/marketing/Changelog"));
const Roadmap = lazy(() => import("./pages/marketing/Roadmap"));
const Status = lazy(() => import("./pages/marketing/Status"));
const Help = lazy(() => import("./pages/marketing/Help"));
const Careers = lazy(() => import("./pages/marketing/Careers"));
const Privacy = lazy(() => import("./pages/marketing/Privacy"));
const Terms = lazy(() => import("./pages/marketing/Terms"));
const Cookies = lazy(() => import("./pages/marketing/Cookies"));
const Gdpr = lazy(() => import("./pages/marketing/Gdpr"));
const Security = lazy(() => import("./pages/marketing/Security"));

import { QueryCache, MutationCache } from "@tanstack/react-query";
import { trackEvent } from "@/lib/analytics";

// R16 | Global React Query error hook. Silent query failures no longer
// stay silent | every error is fingerprinted into the analytics pipeline so
// broken endpoints surface on the admin dashboard the same way client-side
// exceptions do.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
  queryCache: new QueryCache({
    onError: (error, query) => {
      try {
        trackEvent("query.error", {
          key: JSON.stringify(query.queryKey).slice(0, 200),
          message: (error as Error)?.message?.slice(0, 200) ?? "unknown",
        });
      } catch {
        // never let telemetry crash a query
      }
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      try {
        trackEvent("mutation.error", {
          key: mutation.options.mutationKey
            ? JSON.stringify(mutation.options.mutationKey).slice(0, 200)
            : "anon",
          message: (error as Error)?.message?.slice(0, 200) ?? "unknown",
        });
      } catch {
        // never let telemetry crash a mutation
      }
    },
  }),
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <TenantProvider>
          <SkipToContent />
          <RouteAnnouncer />
          <BackgroundTaskAnnouncer />
          <ShortcutsOverlay />
          <GlobalCommandPalette />
          <MobileBottomBar />
          <PWAInstallPrompt />
          <RedirectGate />
          <SeoOverrides />
          <SchemaDriftBanner />

          <Suspense fallback={<RouteSkeleton />}>
            <RouteErrorBoundary scope="app-routes">
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/search" element={<SearchResults />} />
              <Route path="/tools" element={<AllTools />} />
              <Route path="/discover" element={<DiscoverTools />} />
              <Route path="/tools/:categorySlug" element={<ToolCategoryPage />} />
              <Route path="/tools/:categorySlug/:toolSlug" element={<CanonicalToolRedirect />} />
              <Route path="/category/:slug" element={<CategoryHub />} />
              <Route path="/category/:slug/:subSlug" element={<SubcategoryHub />} />
              <Route path="/workflows" element={<WorkflowsIndex />} />
              <Route path="/workflows/:slug" element={<WorkflowHub />} />
              <Route path="/convert/:pair" element={<ConvertPair />} />
              <Route path="/workspace" element={<Workspace />} />
              <Route path="/team" element={<TeamSettings />} />
              <Route path="/history" element={<History />} />
              <Route path="/executions" element={<ProtectedRoute><Executions /></ProtectedRoute>} />
              <Route path="/executions/:id" element={<ProtectedRoute><Executions /></ProtectedRoute>} />
              <Route path="/trust" element={<Trust />} />
              <Route path="/status" element={<StatusPage />} />
              <Route path="/internal/design" element={<InternalDesign />} />
              {/* PDF Tools */}
              {registryToolRoutes.map(({ path, Component }) => <Route key={path} path={path} element={<Component />} />)}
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
              {/* Advanced PDF */}
              <Route path="/pdf-page-size-changer" element={<PdfPageSizeChanger />} />
              <Route path="/add-header-footer" element={<AddHeaderFooter />} />
              <Route path="/extract-images-pdf" element={<ExtractImagesPdf />} />
              <Route path="/flatten-pdf" element={<FlattenPdf />} />
              <Route path="/pdf-metadata-editor" element={<PdfMetadataEditor />} />
              <Route path="/annotate-pdf" element={<AnnotatePdf />} />
              {/* New PDF Tools */}
              <Route path="/remove-watermark-pdf" element={<RemoveWatermarkPdf />} />
              <Route path="/replace-text-pdf" element={<ReplaceTextPdf />} />
              <Route path="/highlight-pdf" element={<HighlightPdf />} />
              <Route path="/fill-pdf-forms" element={<FillPdfForms />} />
              <Route path="/batch-pdf-converter" element={<BatchPdfConverter />} />
              <Route path="/bulk-pdf-compression" element={<BulkPdfCompression />} />
              <Route path="/pdf-bookmark-editor" element={<PdfBookmarkEditor />} />
              <Route path="/add-pdf-permissions" element={<AddPdfPermissions />} />
              <Route path="/digital-signature-validator" element={<DigitalSignatureValidator />} />
              {/* Image Tools */}
              <Route path="/image-converter" element={<ImageConverter />} />
              <Route path="/image-resizer" element={<ImageResizer />} />
              <Route path="/image-upscaler" element={<ImageUpscaler />} />
              <Route path="/remove-background" element={<RemoveBackground />} />
              <Route path="/add-text-to-photo" element={<AddTextToPhoto />} />
              <Route path="/photo-collage" element={<PhotoCollage />} />
              <Route path="/instagram-story-maker" element={<InstagramStoryMaker />} />
              {/* Word Tools */}
              <Route path="/word-to-html" element={<WordToHtml />} />
              <Route path="/word-to-txt" element={<WordToTxt />} />
              <Route path="/word-to-jpg" element={<WordToJpg />} />
              <Route path="/word-to-png" element={<WordToPng />} />
              <Route path="/word-splitter" element={<WordSplitter />} />
              <Route path="/word-page-extractor" element={<WordPageExtractor />} />
              <Route path="/word-compressor" element={<WordCompressor />} />
              {/* Excel Tools */}
              <Route path="/excel-to-csv" element={<ExcelToCsv />} />
              <Route path="/csv-to-excel" element={<CsvToExcel />} />
              <Route path="/excel-to-json" element={<ExcelToJson />} />
              <Route path="/json-to-excel" element={<JsonToExcel />} />
              <Route path="/excel-sheet-splitter" element={<ExcelSheetSplitter />} />
              <Route path="/excel-sheet-merger" element={<ExcelSheetMerger />} />
              <Route path="/excel-formula-extractor" element={<ExcelFormulaExtractor />} />
              {/* Text Tools */}
              <Route path="/text-to-speech" element={<TextToSpeech />} />
              <Route path="/speech-to-text" element={<SpeechToText />} />
              <Route path="/word-counter" element={<WordCounter />} />
              <Route path="/case-converter" element={<CaseConverter />} />
              <Route path="/remove-duplicate-lines" element={<RemoveDuplicateLines />} />
              {/* PowerPoint Tools */}
              <Route path="/ppt-to-images" element={<PptToImages />} />
              <Route path="/ppt-splitter" element={<PptSplitter />} />
              <Route path="/ppt-compressor" element={<PptCompressor />} />
              {/* Image Conversion */}
              <Route path="/png-to-jpg" element={<PngToJpg />} />
              <Route path="/jpg-to-png" element={<JpgToPng />} />
              <Route path="/webp-to-jpg" element={<WebpToJpg />} />
              <Route path="/webp-to-png" element={<WebpToPng />} />
              <Route path="/jpg-to-webp" element={<JpgToWebp />} />
              <Route path="/png-to-webp" element={<PngToWebp />} />
              <Route path="/heic-to-jpg" element={<HeicToJpg />} />
              <Route path="/heic-to-png" element={<HeicToPng />} />
              <Route path="/gif-to-jpg" element={<GifToJpg />} />
              <Route path="/svg-to-png" element={<SvgToPng />} />
              <Route path="/svg-to-jpg" element={<SvgToJpg />} />
              <Route path="/bmp-to-png" element={<BmpToPng />} />
              {/* Image Editing */}
              <Route path="/image-cropper" element={<ImageCropper />} />
              <Route path="/image-rotator" element={<ImageRotator />} />
              <Route path="/image-flipper" element={<ImageFlipper />} />
              <Route path="/blur-image" element={<BlurImage />} />
              <Route path="/sharpen-image" element={<SharpenImage />} />
              <Route path="/adjust-brightness" element={<AdjustBrightness />} />
              <Route path="/adjust-contrast" element={<AdjustContrast />} />
              <Route path="/image-saturation" element={<ImageSaturation />} />
              <Route path="/image-border" element={<ImageBorder />} />
              <Route path="/image-filters" element={<ImageFilters />} />
              <Route path="/image-background-blur" element={<ImageBackgroundBlur />} />
              <Route path="/image-pixelate" element={<ImagePixelate />} />
              {/* Image Optimization */}
              <Route path="/image-compressor" element={<ImageCompressor />} />
              <Route path="/jpg-compressor" element={<JpgCompressor />} />
              <Route path="/png-compressor" element={<PngCompressor />} />
              <Route path="/webp-compressor" element={<WebpCompressor />} />
              <Route path="/image-metadata-viewer" element={<ImageMetadataViewer />} />
              <Route path="/remove-image-metadata" element={<RemoveImageMetadata />} />
              {/* Image Utilities */}
                            <Route path="/screenshot-to-image" element={<Navigate to="/tools" replace />} />
              <Route path="/image-color-palette" element={<ImageColorPalette />} />
              <Route path="/image-format-detector" element={<ImageFormatDetector />} />
              <Route path="/image-dpi-checker" element={<ImageDpiChecker />} />
              {/* Developer Tools */}
              <Route path="/json-formatter" element={<JsonFormatter />} />
              <Route path="/json-validator" element={<JsonValidator />} />
              <Route path="/json-minifier" element={<JsonMinifier />} />
              <Route path="/json-to-csv" element={<JsonToCsvDev />} />
              <Route path="/json-to-xml" element={<JsonToXml />} />
              <Route path="/json-to-yaml" element={<JsonToYaml />} />
              <Route path="/json-to-base64" element={<JsonToBase64Dev />} />
              <Route path="/base64-encoder" element={<Base64Encoder />} />
              <Route path="/base64-decoder" element={<Base64Decoder />} />
              <Route path="/url-encoder" element={<UrlEncoderPage />} />
              <Route path="/url-decoder" element={<UrlDecoderPage />} />
              <Route path="/html-encoder" element={<HtmlEncoderPage />} />
              <Route path="/html-decoder" element={<HtmlDecoderPage />} />
              <Route path="/html-beautifier" element={<HtmlBeautifier />} />
              <Route path="/css-beautifier" element={<CssBeautifier />} />
              <Route path="/js-beautifier" element={<JsBeautifier />} />
              <Route path="/html-minifier" element={<HtmlMinifier />} />
              <Route path="/css-minifier" element={<CssMinifier />} />
              <Route path="/js-minifier" element={<JsMinifier />} />
              <Route path="/md5-generator" element={<Md5Generator />} />
              <Route path="/sha1-generator" element={<Sha1GeneratorPage />} />
              <Route path="/sha256-generator" element={<Sha256GeneratorPage />} />
              <Route path="/sha512-generator" element={<Sha512GeneratorPage />} />
              <Route path="/password-generator" element={<PasswordGenerator />} />
              <Route path="/uuid-generator" element={<UuidGenerator />} />
              <Route path="/text-diff-checker" element={<TextDiffChecker />} />
              <Route path="/line-sorter" element={<LineSorter />} />
              <Route path="/text-reverser" element={<TextReverser />} />
              <Route path="/regex-tester" element={<RegexTester />} />
              <Route path="/timestamp-converter" element={<TimestampConverter />} />
              <Route path="/unix-time-converter" element={<UnixTimeConverter />} />
              <Route path="/url-parser" element={<UrlParser />} />
              <Route path="/user-agent-parser" element={<UserAgentParser />} />
              <Route path="/http-header-parser" element={<HttpHeaderParser />} />
              <Route path="/color-code-converter" element={<ColorCodeConverter />} />
              <Route path="/lorem-ipsum-generator" element={<LoremIpsumGenerator />} />
              <Route path="/random-string-generator" element={<RandomStringGenerator />} />
              {/* Productivity Tools */}
              <Route path="/qr-code-generator" element={<QrCodeGenerator />} />
              <Route path="/barcode-generator" element={<BarcodeGenerator />} />
              <Route path="/random-number-generator" element={<RandomNumberGenerator />} />
                            <Route path="/random-name-generator" element={<Navigate to="/tools" replace />} />
              <Route path="/random-color-generator" element={<RandomColorGenerator />} />
              <Route path="/random-password-list" element={<RandomPasswordList />} />
                            <Route path="/random-date-generator" element={<Navigate to="/tools" replace />} />
              <Route path="/unit-converter" element={<UnitConverter />} />
              <Route path="/length-converter" element={<LengthConverter />} />
              <Route path="/weight-converter" element={<WeightConverter />} />
              <Route path="/temperature-converter" element={<TemperatureConverter />} />
              <Route path="/area-converter" element={<AreaConverter />} />
              <Route path="/speed-converter" element={<SpeedConverter />} />
              <Route path="/time-converter" element={<TimeConverter />} />
              <Route path="/data-storage-converter" element={<DataStorageConverter />} />
              <Route path="/currency-converter" element={<CurrencyConverter />} />
              <Route path="/percentage-calculator" element={<PercentageCalculator />} />
              <Route path="/age-calculator" element={<AgeCalculator />} />
              <Route path="/date-difference-calculator" element={<DateDifferenceCalculator />} />
              <Route path="/time-duration-calculator" element={<TimeDurationCalculator />} />
              <Route path="/loan-calculator" element={<LoanCalculator />} />
              <Route path="/bmi-calculator" element={<BmiCalculator />} />
              <Route path="/discount-calculator" element={<DiscountCalculator />} />
              <Route path="/tip-calculator" element={<TipCalculator />} />
              <Route path="/scientific-calculator" element={<ScientificCalculator />} />
              <Route path="/average-calculator" element={<AverageCalculator />} />
              <Route path="/character-counter" element={<CharacterCounter />} />
              <Route path="/sentence-counter" element={<SentenceCounter />} />
              <Route path="/text-sorter" element={<TextSorter />} />
              <Route path="/remove-extra-spaces" element={<RemoveExtraSpaces />} />
              <Route path="/remove-duplicate-words" element={<RemoveDuplicateWords />} />
              <Route path="/text-repeater" element={<TextRepeater />} />
              <Route path="/text-to-list" element={<TextToList />} />
              <Route path="/list-to-text" element={<ListToText />} />
              <Route path="/gradient-generator" element={<GradientGenerator />} />
              <Route path="/css-shadow-generator" element={<CssShadowGenerator />} />
              <Route path="/border-radius-generator" element={<BorderRadiusGenerator />} />
              <Route path="/markdown-to-html" element={<MarkdownToHtml />} />
              <Route path="/html-to-markdown" element={<HtmlToMarkdown />} />
              <Route path="/emoji-picker" element={<EmojiPicker />} />
              <Route path="/time-zone-converter" element={<TimeZoneConverter />} />
              <Route path="/uuid-validator" element={<UuidValidator />} />
              <Route path="/color-palette-generator" element={<ColorPaletteGenerator />} />
              {/* New Image Effects */}
                            <Route path="/image-to-ascii" element={<Navigate to="/tools" replace />} />
              <Route path="/image-color-inverter" element={<ImageColorInverter />} />
              <Route path="/image-edge-detector" element={<ImageEdgeDetector />} />
                            <Route path="/image-mosaic" element={<Navigate to="/tools" replace />} />
                            <Route path="/image-tiler" element={<Navigate to="/tools" replace />} />
                            <Route path="/image-reflection" element={<Navigate to="/tools" replace />} />
                            <Route path="/image-noise" element={<Navigate to="/tools" replace />} />
              <Route path="/image-transparency-checker" element={<ImageTransparencyChecker />} />
              <Route path="/image-watermark-previewer" element={<ImageWatermarkPreviewer />} />
                            <Route path="/image-perspective" element={<Navigate to="/tools" replace />} />
              {/* CSV & Data */}
              <Route path="/csv-duplicate-remover" element={<CsvDuplicateRemover />} />
              <Route path="/csv-column-sorter" element={<CsvColumnSorter />} />
              <Route path="/csv-column-filter" element={<CsvColumnFilter />} />
              <Route path="/csv-row-counter" element={<CsvRowCounter />} />
              <Route path="/json-key-extractor" element={<JsonKeyExtractor />} />
              <Route path="/json-flatten" element={<JsonFlatten />} />
              <Route path="/json-to-query-string" element={<JsonToQueryString />} />
              <Route path="/xml-to-json" element={<XmlToJsonPage />} />
              <Route path="/yaml-to-json" element={<YamlToJsonPage />} />
              <Route path="/log-file-formatter" element={<LogFileFormatter />} />
              {/* Text Conversion */}
              <Route path="/text-to-morse" element={<TextToMorse />} />
              <Route path="/morse-to-text" element={<MorseToText />} />
                            <Route path="/text-mirror" element={<Navigate to="/tools" replace />} />
                            <Route path="/random-case" element={<Navigate to="/tools" replace />} />
              <Route path="/text-prefix-suffix" element={<TextPrefixSuffix />} />
              <Route path="/remove-punctuation" element={<RemovePunctuation />} />
              <Route path="/text-to-slug" element={<TextToSlug />} />
              <Route path="/text-column-formatter" element={<TextColumnFormatter />} />
              <Route path="/text-wrap" element={<TextWrap />} />
              <Route path="/text-encoding-detector" element={<TextEncodingDetector />} />
              {/* Security */}
              <Route path="/hmac-generator" element={<HmacGenerator />} />
              <Route path="/checksum-validator" element={<ChecksumValidator />} />
              <Route path="/file-integrity-checker" element={<FileIntegrityChecker />} />
              <Route path="/xor-encrypt" element={<XorEncrypt />} />
              {/* Developer */}
              <Route path="/http-status-lookup" element={<HttpStatusLookup />} />
              <Route path="/mime-type-finder" element={<MimeTypeFinder />} />
              <Route path="/css-unit-converter" element={<CssUnitConverter />} />
                            <Route path="/html-entity-lookup" element={<Navigate to="/tools" replace />} />
              <Route path="/js-obfuscator" element={<JsObfuscator />} />
              <Route path="/js-deobfuscator" element={<JsDeobfuscator />} />
              {/* Design */}
              <Route path="/svg-path-editor" element={<SvgPathEditor />} />
              <Route path="/css-clip-path-generator" element={<CssClipPathGenerator />} />
              <Route path="/favicon-preview" element={<FaviconPreview />} />
              {/* PDF Viewer */}
                            <Route path="/pdf-page-zoom" element={<Navigate to="/tools" replace />} />
                            <Route path="/pdf-reading-mode" element={<Navigate to="/tools" replace />} />
              <Route path="/pdf-blank-page-remover" element={<PdfBlankPageRemover />} />
              {/* New PDF Tools (47-tool expansion) */}
              <Route path="/pdf-to-png" element={<PdfToPng />} />
              <Route path="/png-to-pdf" element={<PngToPdf />} />
              <Route path="/add-image-to-pdf" element={<AddImageToPdf />} />
              <Route path="/add-background-pdf" element={<AddBackgroundPdf />} />
              <Route path="/remove-background-pdf" element={<RemoveBackgroundPdf />} />
              <Route path="/add-shapes-pdf" element={<AddShapesToPdf />} />
              <Route path="/duplicate-pdf-pages" element={<DuplicatePdfPages />} />
              <Route path="/insert-page-pdf" element={<InsertPagePdf />} />
              <Route path="/replace-pdf-page" element={<ReplacePdfPage />} />
              <Route path="/split-pdf-by-size" element={<SplitPdfBySize />} />
              <Route path="/underline-pdf-text" element={<UnderlinePdfText />} />
              <Route path="/strikethrough-pdf-text" element={<StrikethroughPdfText />} />
              <Route path="/draw-on-pdf" element={<DrawOnPdf />} />
              <Route path="/add-arrows-pdf" element={<AddArrowsPdf />} />
              <Route path="/pdf-markup-tool" element={<PdfMarkupTool />} />
              <Route path="/pdf-page-counter" element={<PdfPageCounter />} />
              <Route path="/pdf-word-counter" element={<PdfWordCounter />} />
              <Route path="/pdf-file-size-checker" element={<PdfFileSizeChecker />} />
              <Route path="/pdf-page-size-checker" element={<PdfPageSizeChecker />} />
              <Route path="/optimize-pdf-printing" element={<OptimizePdfPrinting />} />
              <Route path="/remove-unused-objects" element={<RemoveUnusedObjects />} />
              <Route path="/compress-images-pdf" element={<CompressImagesPdf />} />
              <Route path="/reduce-pdf-resolution" element={<ReducePdfResolution />} />
              <Route path="/clean-pdf" element={<CleanPdf />} />
              <Route path="/remove-hidden-data" element={<RemoveHiddenData />} />
              <Route path="/extract-pdf-form-data" element={<ExtractPdfFormData />} />
              <Route path="/pdf-thumbnail-generator" element={<PdfThumbnailGenerator />} />
              <Route path="/email-to-pdf" element={<EmailToPdf />} />
              <Route path="/pdf-booklet-creator" element={<PdfBookletCreator />} />
              <Route path="/batch-pdf-renamer" element={<BatchPdfRenamer />} />
              <Route path="/pdf-bookmark-extractor" element={<PdfBookmarkExtractor />} />
              <Route path="/secure-pdf-sharing" element={<SecurePdfSharing />} />
              <Route path="/remove-pdf-restrictions" element={<RemovePdfRestrictions />} />
              <Route path="/create-fillable-pdf" element={<CreateFillablePdf />} />
              {/* New expansion tools */}
              <Route path="/pdf-font-extractor" element={<PdfFontExtractor />} />
              <Route path="/pdf-link-extractor" element={<PdfLinkExtractor />} />
              <Route path="/pdf-accessibility-checker" element={<PdfAccessibilityChecker />} />
              <Route path="/pdf-structure-viewer" element={<PdfStructureViewer />} />
              <Route path="/pdf-page-shuffle" element={<PdfPageShuffle />} />
              <Route path="/image-histogram" element={<ImageHistogram />} />
              <Route path="/image-channel-splitter" element={<ImageChannelSplitter />} />
              <Route path="/image-gamma" element={<ImageGamma />} />
              <Route path="/image-threshold" element={<ImageThreshold />} />
              <Route path="/image-posterize" element={<ImagePosterize />} />
              <Route path="/image-color-quantizer" element={<ImageColorQuantizer />} />
              <Route path="/image-orientation-fixer" element={<ImageOrientationFixer />} />
              <Route path="/meta-tag-analyzer" element={<MetaTagAnalyzer />} />
              <Route path="/keyword-density-analyzer" element={<KeywordDensityAnalyzer />} />
              <Route path="/serp-preview" element={<SerpPreview />} />
              <Route path="/robots-txt-tester" element={<RobotsTxtTester />} />
              <Route path="/html-sitemap-generator" element={<HtmlSitemapGenerator />} />
              <Route path="/css-analyzer" element={<CssAnalyzer />} />
              <Route path="/js-dependency-analyzer" element={<JsDependencyAnalyzer />} />
              <Route path="/page-speed-estimator" element={<PageSpeedEstimator />} />
              <Route path="/base58-encoder" element={<Base58Encoder />} />
              <Route path="/base58-decoder" element={<Base58Decoder />} />
              <Route path="/hex-text-converter" element={<HexTextConverter />} />
              <Route path="/binary-text-converter" element={<BinaryTextConverter />} />
              <Route path="/jwt-expiry-checker" element={<JwtExpiryChecker />} />
              <Route path="/salt-generator" element={<SaltGenerator />} />
              <Route path="/secure-token-generator" element={<SecureTokenGenerator />} />
              <Route path="/password-strength-analyzer" element={<PasswordStrengthAnalyzer />} />
              <Route path="/json-to-table" element={<JsonToTable />} />
              <Route path="/csv-to-xml" element={<CsvToXml />} />
              <Route path="/xml-to-csv" element={<XmlToCsv />} />
              <Route path="/yaml-validator" element={<YamlValidator />} />
              <Route path="/xml-formatter" element={<XmlFormatter />} />
              <Route path="/xml-minifier" element={<XmlMinifier />} />
              <Route path="/csv-formatter" element={<CsvFormatter />} />
              <Route path="/tsv-converter" element={<TsvConverter />} />
              <Route path="/compound-interest-calculator" element={<CompoundInterestCalc />} />
              <Route path="/emi-calculator" element={<EmiCalc />} />
              <Route path="/mortgage-calculator" element={<MortgageCalc />} />
              <Route path="/roi-calculator" element={<RoiCalc />} />
              <Route path="/profit-margin-calculator" element={<ProfitMarginCalc />} />
              <Route path="/break-even-calculator" element={<BreakEvenCalc />} />
              <Route path="/sales-tax-calculator" element={<SalesTaxCalc />} />
              <Route path="/fuel-cost-calculator" element={<FuelCostCalc />} />
              <Route path="/css-gradient-animator" element={<CssGradientAnimator />} />
              <Route path="/css-button-generator" element={<CssButtonGenerator />} />
              <Route path="/css-loader-generator" element={<CssLoaderGenerator />} />
              <Route path="/svg-blob-generator" element={<SvgBlobGenerator />} />
              <Route path="/svg-pattern-generator" element={<SvgPatternGenerator />} />
                            <Route path="/css-tooltip-generator" element={<Navigate to="/tools" replace />} />
              <Route path="/css-card-generator" element={<CssCardGenerator />} />
              <Route path="/shadow-layer-generator" element={<ShadowLayerGenerator />} />
              {/* Playground - CSS & Design */}
              <Route path="/flexbox-playground" element={<FlexboxPlayground />} />
              <Route path="/css-grid-generator" element={<CssGridGenerator />} />
              <Route path="/bezier-easing-visualizer" element={<BezierEasingVisualizer />} />
              <Route path="/color-blindness-simulator" element={<ColorBlindnessSimulator />} />
                            <Route path="/css-triangle-generator" element={<Navigate to="/tools" replace />} />
              <Route path="/css-scrollbar-styler" element={<ScrollbarStyler />} />
              <Route path="/font-pairing-visualizer" element={<FontPairingVisualizer />} />
              <Route path="/css-filter-generator" element={<CssFilterGenerator />} />
              <Route path="/tint-shade-generator" element={<TintShadeGenerator />} />
              <Route path="/color-harmony-generator" element={<ColorHarmonyGenerator />} />
              <Route path="/nth-child-visualizer" element={<NthChildVisualizer />} />
              <Route path="/css-keyframe-timeline" element={<KeyframeTimeline />} />
              <Route path="/css-reset-generator" element={<CssResetGenerator />} />
              <Route path="/wcag-color-pair" element={<WcagColorPair />} />
              <Route path="/svg-polygon-generator" element={<SvgPolygonGenerator />} />
              <Route path="/css-animation-generator" element={<CssAnimationGenerator />} />
              <Route path="/glassmorphism-generator" element={<GlassmorphismGenerator />} />
              <Route path="/neumorphism-generator" element={<NeumorphismGenerator />} />
              <Route path="/color-accessibility-checker" element={<ColorAccessibilityChecker />} />
              {/* Advanced Developer (Category 2) */}
              <Route path="/jwt-decoder" element={<JwtDecoder />} />
              <Route path="/sql-formatter" element={<SqlFormatter />} />
              <Route path="/sql-minifier" element={<SqlMinifier />} />
              <Route path="/graphql-formatter" element={<GraphqlFormatter />} />
              <Route path="/cron-expression-parser" element={<CronExpressionParser />} />
                            <Route path="/regex-cheatsheet" element={<Navigate to="/tools" replace />} />
              <Route path="/slugify-text" element={<SlugifyText />} />
              <Route path="/query-string-parser" element={<QueryStringParser />} />
              <Route path="/query-string-builder" element={<QueryStringBuilder />} />
              <Route path="/env-file-formatter" element={<EnvFileFormatter />} />
              <Route path="/env-to-json" element={<EnvToJson />} />
              <Route path="/markdown-table-generator" element={<MarkdownTableGenerator />} />
                            <Route path="/ascii-table-generator" element={<Navigate to="/tools" replace />} />
              <Route path="/curl-to-fetch" element={<CurlToFetch />} />
              <Route path="/http-request-builder" element={<HttpRequestBuilder />} />
              <Route path="/unicode-inspector" element={<UnicodeInspector />} />
              <Route path="/unicode-escape" element={<UnicodeEscape />} />
              <Route path="/unicode-unescape" element={<UnicodeUnescape />} />
              <Route path="/string-escape" element={<StringEscape />} />
              <Route path="/string-unescape" element={<StringUnescape />} />
              <Route path="/ip-address-inspector" element={<IpAddressLookup />} />
              {/* Advanced Text & Content (Category 3) */}
              <Route path="/reading-time-calculator" element={<ReadingTimeCalculator />} />
              <Route path="/keyword-extractor" element={<KeywordExtractor />} />
              <Route path="/word-frequency-analyzer" element={<WordFrequencyAnalyzer />} />
              <Route path="/palindrome-checker" element={<PalindromeChecker />} />
                            <Route path="/anagram-generator" element={<Navigate to="/tools" replace />} />
              <Route path="/text-similarity-checker" element={<TextSimilarityChecker />} />
              <Route path="/sentence-complexity" element={<SentenceComplexity />} />
                            <Route path="/stop-words-highlighter" element={<Navigate to="/tools" replace />} />
              <Route path="/text-statistics" element={<TextStatistics />} />
              <Route path="/markdown-preview" element={<MarkdownPreview />} />
              <Route path="/find-and-replace" element={<FindAndReplace />} />
              <Route path="/reverse-words" element={<ReverseWords />} />
              <Route path="/title-case-converter" element={<TitleCaseConverter />} />
                            <Route path="/random-text-generator" element={<Navigate to="/tools" replace />} />
                            <Route path="/lipogram-checker" element={<Navigate to="/tools" replace />} />
                            <Route path="/acronym-generator" element={<Navigate to="/tools" replace />} />
                            <Route path="/pig-latin-translator" element={<Navigate to="/tools" replace />} />
              <Route path="/caesar-cipher" element={<CaesarCipher />} />
                            <Route path="/text-to-ascii-art" element={<Navigate to="/tools" replace />} />
                            <Route path="/tongue-twister-analyzer" element={<Navigate to="/tools" replace />} />
                            <Route path="/text-tone-analyzer" element={<Navigate to="/tools" replace />} />
              <Route path="/syllable-counter" element={<SyllableCounter />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
              <Route path="/oauth/authorize" element={<OAuthAuthorize />} />
              <Route path="/settings/team" element={<ProtectedRoute><TeamManagement /></ProtectedRoute>} />
              <Route path="/settings/workspace" element={<ProtectedRoute><WorkspaceSettings /></ProtectedRoute>} />
              <Route path="/settings/connected-apps" element={<ProtectedRoute><ConnectedApps /></ProtectedRoute>} />
              <Route path="/settings/oauth-events" element={<ProtectedRoute><OAuthEvents /></ProtectedRoute>} />
              <Route path="/device" element={<OAuthDevice />} />
              <Route path="/admin/oauth-signing-keys" element={<ProtectedRoute><AdminOAuthSigningKeys /></ProtectedRoute>} />
              <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
              <Route path="/settings/portal" element={<ProtectedRoute><CustomerPortal /></ProtectedRoute>} />
              <Route path="/docs" element={<Docs />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/blog/:slug" element={<BlogPost />} />
              <Route path="/community" element={<Community />} />
              <Route path="/community/leaderboard" element={<CommunityLeaderboard />} />
              <Route path="/community/:slug" element={<CommunityThread />} />
              <Route path="/u/:userId" element={<PublicProfile />} />
              <Route path="/marketplace" element={<Marketplace />} />
              <Route path="/marketplace/:slug" element={<MarketplaceListing />} />
              <Route path="/contact-sales" element={<ContactSales />} />
              <Route path="/admin/enterprise" element={<AdminRoute><AdminEnterprise /></AdminRoute>} />
              <Route path="/developers" element={<Developers />} />
              {/* Marketing pages */}
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/changelog" element={<Changelog />} />
              <Route path="/roadmap" element={<Roadmap />} />
              <Route path="/status" element={<Status />} />
              <Route path="/help" element={<Help />} />
              <Route path="/careers" element={<Careers />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/cookies" element={<Cookies />} />
              <Route path="/gdpr" element={<Gdpr />} />
              <Route path="/security" element={<Security />} />
              {/* Legacy dashboard routes removed - see removal plan */}
              <Route path="/ai/summarize" element={<AiSummarize />} />

              {/* Admin routes */}
              <Route path="/dashboard/admin/cms" element={<AdminRoute><AdminCms /></AdminRoute>} />
              <Route path="/admin/moderation" element={<AdminRoute><AdminModeration /></AdminRoute>} />
              <Route path="/admin/changelog" element={<AdminRoute><AdminChangelog /></AdminRoute>} />
              <Route path="/admin/openapi" element={<AdminRoute><AdminOpenApi /></AdminRoute>} />
              <Route path="/admin/blog-calendar" element={<AdminRoute><AdminBlogCalendar /></AdminRoute>} />
              <Route path="/admin/ai/models" element={<AdminRoute><AdminAiModels /></AdminRoute>} />
              <Route path="/admin/ai/prompts" element={<AdminRoute><AdminAiPrompts /></AdminRoute>} />
              <Route path="/admin/ai/routing" element={<AdminRoute><AdminAiRouting /></AdminRoute>} />
              <Route path="/admin/ai/budgets" element={<AdminRoute><AdminAiBudgets /></AdminRoute>} />
              <Route path="/admin/ai/experiments" element={<AdminRoute><AdminAiExperiments /></AdminRoute>} />
              <Route path="/admin/ai/evaluations" element={<AdminRoute><AdminAiEvaluations /></AdminRoute>} />
              <Route path="/admin/ai/knowledge" element={<AdminRoute><AdminAiKnowledge /></AdminRoute>} />
              <Route path="/admin/ai/agents" element={<AdminRoute><AdminAiAgents /></AdminRoute>} />
              <Route path="/admin/ai/mcp" element={<AdminRoute><AdminAiMcp /></AdminRoute>} />
              <Route path="/admin/ai/approvals" element={<AdminRoute><AdminAiApprovals /></AdminRoute>} />
              <Route path="/admin/ai/schedules" element={<AdminRoute><AdminAiSchedules /></AdminRoute>} />
              <Route path="/admin/ai/observability" element={<AdminRoute><AdminAiObservability /></AdminRoute>} />
              <Route path="/admin/errors" element={<AdminRoute><AdminErrorGroups /></AdminRoute>} />
              <Route path="/admin/errors/inspector" element={<AdminRoute><AdminErrorInspector /></AdminRoute>} />
              <Route path="/admin/ai/memory" element={<AdminRoute><AdminAiMemory /></AdminRoute>} />
              <Route path="/admin/ai/costs" element={<AdminRoute><AdminAiCosts /></AdminRoute>} />
              <Route path="/admin/alerts/webhooks" element={<AdminRoute><AdminAlertWebhooks /></AdminRoute>} />
              <Route path="/admin/files/shares" element={<AdminRoute><AdminShareAnalytics /></AdminRoute>} />
              <Route path="/admin/files/quotas" element={<AdminRoute><AdminFileQuotas /></AdminRoute>} />
              <Route path="/agents" element={<ProtectedRoute><Agents /></ProtectedRoute>} />

              <Route path="/admin/content-health" element={<AdminRoute><ContentHealth /></AdminRoute>} />
              <Route path="/admin/performance" element={<AdminRoute><AdminPerformance /></AdminRoute>} />
              <Route path="/credits" element={<Credits />} />
              <Route path="/billing" element={<ProtectedRoute><Billing /></ProtectedRoute>} />
              <Route path="/settings/notifications" element={<ProtectedRoute><NotificationSettings /></ProtectedRoute>} />
              <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
              <Route path="/assistant" element={<Assistant />} />
              <Route path="/referral" element={<Referral />} />
              <Route path="/newsletter/confirm" element={<NewsletterConfirm />} />
              {/* Legacy */}
              <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
              <Route path="/my" element={<ProtectedRoute><MyHub /></ProtectedRoute>} />
              <Route path="/my/reviews" element={<ProtectedRoute><MyReviews /></ProtectedRoute>} />
              <Route path="/my/bookmarks" element={<ProtectedRoute><MyBookmarks /></ProtectedRoute>} />
              <Route path="/my/installs" element={<ProtectedRoute><MyInstalls /></ProtectedRoute>} />
              <Route path="/my/api-keys" element={<ProtectedRoute><ApiKeys /></ProtectedRoute>} />
              <Route path="/settings/api-keys" element={<ProtectedRoute><ApiKeys /></ProtectedRoute>} />
              <Route path="/settings/ai-usage" element={<ProtectedRoute><AiUsage /></ProtectedRoute>} />
              <Route path="/my/workspace-billing" element={<ProtectedRoute><WorkspaceBilling /></ProtectedRoute>} />
              <Route path="/my/listings" element={<ProtectedRoute><MyListings /></ProtectedRoute>} />
              <Route path="/my/earnings" element={<ProtectedRoute><DeveloperEarnings /></ProtectedRoute>} />
              <Route path="/admin" element={<AdminRoute><AdminPanel /></AdminRoute>} />
              <Route path="/admin/debug" element={<AdminRoute><AdminDebug /></AdminRoute>} />

              <Route path="/invite/:token" element={<InviteAccept />} />
              <Route path="/pipelines" element={<ProtectedRoute><Pipelines /></ProtectedRoute>} />
              <Route path="/pipelines/:id" element={<ProtectedRoute><PipelineDetail /></ProtectedRoute>} />
              <Route path="/admin/webhooks" element={<AdminRoute><WebhooksAdmin /></AdminRoute>} />
              <Route path="/webhooks" element={<WebhookPlatform />} />
              <Route path="/admin/dlq" element={<AdminRoute><AdminDlq /></AdminRoute>} />
              <Route path="/admin/notifications" element={<AdminRoute><AdminNotifications /></AdminRoute>} />
              <Route path="/pricing/enterprise" element={<EnterpriseQuote />} />
              <Route path="/admin/quotes" element={<AdminRoute><QuotesAdmin /></AdminRoute>} />
              <Route path="/admin/payouts" element={<AdminRoute><PayoutsAdmin /></AdminRoute>} />
              <Route path="/admin/categories" element={<AdminRoute><CategoriesAdmin /></AdminRoute>} />
              <Route path="/admin/categories/insights" element={<AdminRoute><CategoriesInsights /></AdminRoute>} />
              
              
              <Route path="/admin/sso" element={<AdminRoute><SsoAdmin /></AdminRoute>} />
              <Route path="/admin/tenants" element={<AdminRoute><TenantsAdmin /></AdminRoute>} />
              <Route path="/developers/api" element={<DevelopersPortal />} />
              <Route path="/developers/oauth-apps" element={<ProtectedRoute><OAuthApps /></ProtectedRoute>} />
              <Route path="/developers/oauth-apps/:id/analytics" element={<ProtectedRoute><OAuthAppAnalytics /></ProtectedRoute>} />
              <Route path="/developers/signin-button" element={<SignInButtonGenerator />} />
              <Route path="/developers/login-plugins" element={<LoginPlugins />} />
              <Route path="/developers/chrome-extension" element={<ChromeExtensionAndEmbed />} />
              <Route path="/developers/embed" element={<ChromeExtensionAndEmbed />} />


              <Route path="/embed" element={<EmbedDocs />} />
              <Route path="/dpa" element={<Dpa />} />
              <Route path="/s/:code" element={<ShortLink />} />
              <Route path="/enterprise/on-premise" element={<OnPremise />} />
              <Route path="/admin/growth" element={<AdminRoute><AdminGrowth /></AdminRoute>} />
              <Route path="/admin/oauth-apps" element={<AdminRoute><AdminOAuthApps /></AdminRoute>} />
              <Route path="/admin/oauth-analytics" element={<AdminRoute><AdminOAuthAnalytics /></AdminRoute>} />
              <Route path="/admin/enterprise-sso" element={<AdminRoute><AdminEnterpriseSso /></AdminRoute>} />
              <Route path="/admin/audit-export" element={<AdminRoute><AdminAuditExport /></AdminRoute>} />
              <Route path="/settings/passkeys" element={<ProtectedRoute><Passkeys /></ProtectedRoute>} />
              <Route path="/settings/two-factor" element={<ProtectedRoute><TwoFactor /></ProtectedRoute>} />
              <Route path="/settings/account-recovery" element={<ProtectedRoute><AccountRecovery /></ProtectedRoute>} />

              {/* Shared, permission-driven dashboard shell for every role */}
              <Route path="/dashboard" element={<DashLayout />}>
                <Route index element={<DashOverview />} />
                <Route path="favorites" element={<DashFavorites />} />
                <Route path="recent" element={<DashRecent />} />
                <Route path="plans" element={<DashPlans />} />
                <Route path="account" element={<DashAccount />} />
                <Route path="canvas" element={<RequirePermission slug="canvas.save"><DashCanvas /></RequirePermission>} />
                <Route path="team" element={<RequirePermission slug="team.manage"><TeamPage /></RequirePermission>} />
                <Route path="content/tools" element={<RequirePermission slug="content.edit"><ToolContentLibrary /></RequirePermission>} />
                <Route path="content/queue" element={<RequirePermission slug="content.review"><ContentQueue /></RequirePermission>} />
                <Route path="content/personas" element={<RequirePermission slug="personas.manage"><DashPersonas /></RequirePermission>} />
                <Route path="content/blog" element={<RequirePermission slug="blog.view"><BlogPage /></RequirePermission>} />
                <Route path="content/media" element={<RequirePermission slug="media.manage"><MediaPage /></RequirePermission>} />
                <Route path="seo" element={<RequirePermission slug="seo.manage"><SeoOverview /></RequirePermission>} />
                <Route path="seo/meta" element={<RequirePermission slug="seo.manage"><MetaEditor /></RequirePermission>} />
                <Route path="seo/sitemap" element={<RequirePermission slug="seo.manage"><SitemapManager /></RequirePermission>} />
                <Route path="seo/redirects" element={<RequirePermission slug="seo.manage"><SeoRedirects /></RequirePermission>} />
                <Route path="seo/keywords" element={<RequirePermission slug="seo.manage"><SeoKeywords /></RequirePermission>} />
                <Route path="admin/users" element={<RequirePermission slug="users.manage"><DashAdminUsers /></RequirePermission>} />
                <Route path="admin/tools" element={<RequirePermission slug="tools.manage"><ToolCatalogueLink /></RequirePermission>} />
                <Route path="admin/billing" element={<RequirePermission slug="billing.manage"><DashAdminBilling /></RequirePermission>} />
                <Route path="admin/analytics" element={<RequirePermission slug="analytics.view"><DashAdminAnalytics /></RequirePermission>} />
                <Route path="admin/audit" element={<RequirePermission slug="audit.view"><DashAdminAudit /></RequirePermission>} />
                <Route path="admin/roadmap" element={<RequirePermission slug="admin.access"><DashAdminRoadmap /></RequirePermission>} />
                <Route path="admin/flags" element={<RequirePermission slug="flags.manage"><DashAdminFlags /></RequirePermission>} />
                <Route path="admin/compliance" element={<RequirePermission slug="compliance.manage"><DashAdminCompliance /></RequirePermission>} />
                <Route path="admin/settings" element={<RequirePermission slug="settings.manage"><DashAdminSettings /></RequirePermission>} />
                <Route path="support" element={<RequirePermission slug="support.tickets"><SupportPage /></RequirePermission>} />
                <Route path="growth" element={<RequirePermission slug="growth.view"><GrowthPage /></RequirePermission>} />
                <Route path="developer" element={<RequirePermission slug="developer.portal"><DeveloperPage /></RequirePermission>} />
              </Route>


              <Route path="/admin/console" element={<AdminRoute><AdminConsole /></AdminRoute>} />
              <Route path="/orgs/:orgId/members" element={<ProtectedRoute><OrgMembers /></ProtectedRoute>} />
              <Route path="/admin/marketplace" element={<AdminRoute><MarketplaceModeration /></AdminRoute>} />
              <Route path="/admin/feature-flags" element={<AdminRoute><FeatureFlagsAdmin /></AdminRoute>} />
              <Route path="/admin/execution" element={<AdminRoute><AdminExecutionEngine /></AdminRoute>} />
              <Route path="/admin/audit-logs" element={<AdminRoute><AuditLogsAdmin /></AdminRoute>} />
              <Route path="/bugs" element={<BugReports />} />
              <Route path="/feature-requests" element={<FeatureRequests />} />
              <Route path="/admin/bugs" element={<AdminRoute><BugReportsAdmin /></AdminRoute>} />
              <Route path="/newsletter" element={<NewsletterSignup />} />
              <Route path="/privacy/requests" element={<DsrRequests />} />
              <Route path="/privacy/verify" element={<DsrVerify />} />
              <Route path="/admin/compliance" element={<AdminCompliance />} />
              <Route path="/admin/dr" element={<AdminRoute><AdminDr /></AdminRoute>} />
              <Route path="/admin/forum-moderation" element={<AdminRoute><ForumModeration /></AdminRoute>} />
              <Route path="/admin/moderation-audit" element={<AdminRoute><ModerationAuditLog /></AdminRoute>} />
              <Route path="/invite/:token" element={<InvitationAccept />} />
              <Route path="/admin/directory" element={<AdminRoute><DirectoryLayout /></AdminRoute>}>
                <Route index element={<DirectoryOrgsList />} />
                <Route path="orgs/:orgId" element={<DirectoryOrgOverview />} />
                <Route path="orgs/:orgId/members" element={<DirectoryMembers />} />
                <Route path="orgs/:orgId/workspaces" element={<DirectoryWorkspaces />} />
                <Route path="orgs/:orgId/teams" element={<DirectoryTeams />} />
                <Route path="orgs/:orgId/departments" element={<DirectoryDepartments />} />
                <Route path="orgs/:orgId/invitations" element={<DirectoryInvitations />} />
                <Route path="orgs/:orgId/scim" element={<DirectoryScim />} />
                <Route path="orgs/:orgId/webhooks" element={<DirectoryWebhooks />} />
                <Route path="orgs/:orgId/audit" element={<DirectoryAudit />} />
              </Route>
              <Route path="/admin/authz" element={<AdminRoute><AuthzAdmin /></AdminRoute>} />
              <Route path="/admin/tools" element={<AdminRoute><AdminToolCatalog /></AdminRoute>} />
              <Route path="/admin/tools/platform" element={<AdminRoute><AdminToolPlatform /></AdminRoute>} />
              <Route path="/admin/tools/ai-ops" element={<AdminRoute><AdminToolAiOps /></AdminRoute>} />
              <Route path="/admin/ratings" element={<AdminRoute><AdminRatingModeration /></AdminRoute>} />
              <Route path="/admin/marketplace" element={<AdminRoute><AdminMarketplace /></AdminRoute>} />
              <Route path="/developers/payouts" element={<ProtectedRoute><DeveloperPayouts /></ProtectedRoute>} />
              <Route path="/developers/apply" element={<ProtectedRoute><DeveloperOnboarding /></ProtectedRoute>} />
              <Route path="/admin/developers" element={<AdminRoute><AdminDeveloperApplications /></AdminRoute>} />
              <Route path="/admin/curation" element={<AdminRoute><AdminCuration /></AdminRoute>} />
              <Route path="/admin/analytics" element={<AdminRoute><AdminAnalytics /></AdminRoute>} />
              <Route path="/admin/event-tracking" element={<AdminRoute><AdminEventTracking /></AdminRoute>} />

              <Route path="/admin/sre" element={<AdminRoute><AdminSre /></AdminRoute>} />
              <Route path="/admin/security" element={<AdminRoute><AdminSecurity /></AdminRoute>} />
              <Route path="/admin/finops" element={<AdminRoute><AdminFinOps /></AdminRoute>} />
              <Route path="/admin/web-vitals" element={<AdminRoute><AdminWebVitals /></AdminRoute>} />
              <Route path="/admin/experiments" element={<AdminRoute><AdminExperiments /></AdminRoute>} />
              <Route path="/admin/i18n" element={<AdminRoute><AdminI18n /></AdminRoute>} />
              <Route path="/admin/search" element={<AdminRoute><AdminSearch /></AdminRoute>} />
              <Route path="/admin/workflows" element={<AdminRoute><AdminWorkflows /></AdminRoute>} />
              <Route path="/admin/ai-workflows" element={<AdminRoute><AdminAiWorkflows /></AdminRoute>} />
              <Route path="/inbox" element={<ProtectedRoute><WorkflowInbox /></ProtectedRoute>} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/system-status" element={<PublicStatusPage />} />
              <Route path="/s/:token" element={<SharePage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </RouteErrorBoundary>
          </Suspense>
          <DiagnosticsOverlay />
          </TenantProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
