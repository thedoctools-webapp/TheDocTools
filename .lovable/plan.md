

# Plan: Build Remaining 21 Tools

## Gap Analysis

Cross-referencing the requested 21 tools against existing pages:

| Requested Tool | Existing? | Action |
|---|---|---|
| **PDF Tools (12)** | | |
| PDF Page Reorder | OrganizePages.tsx (has drag reorder) | Already exists |
| Remove Watermark from PDF | No | Build new |
| Replace Text in PDF | No | Build new |
| Highlight PDF | No | Build new |
| Fill PDF Forms | No | Build new |
| Batch PDF Converter | No | Build new |
| Bulk PDF Compression | No | Build new |
| PDF Bookmark Editor | No | Build new |
| Convert Scanned PDF to Text (OCR) | OcrPdf.tsx exists | Already exists |
| Remove PDF Password | UnlockPdf.tsx exists | Already exists |
| Add PDF Permissions | No | Build new |
| Digital Signature Validator | No | Build new |
| **Word Tools (5)** | | |
| Word to JPG | No | Build new |
| Word to PNG | No | Build new |
| Word Splitter | No | Build new |
| Word Page Extractor | No | Build new |
| Word Compressor | No | Build new |
| **PowerPoint Tools (4)** | | |
| PPT to Images | No | Build new |
| PPT to PDF | PptToPdf.tsx exists | Already exists |
| PPT Splitter | No | Build new |
| PPT Compressor | No | Build new |

**Result: 18 new tools to build** (3 already exist: PDF Page Reorder, OCR PDF, Remove PDF Password/Unlock PDF, PPT to PDF)

## Technical Approach

All tools are **100% client-side** using existing libraries: `pdf-lib`, `pdfjs-dist`, `tesseract.js`, `mammoth`, `xlsx`, `jszip`, `file-saver`, `jspdf`.

### PDF Tools (9 new)
1. **Remove Watermark** - Re-render pages via pdfjs at full quality, stripping overlay content
2. **Replace Text in PDF** - Render pages via pdfjs, overlay replacement text boxes using pdf-lib
3. **Highlight PDF** - Add yellow rectangle annotations via pdf-lib on user-selected coordinates
4. **Fill PDF Forms** - Detect form fields with pdf-lib `getForm()`, render editable inputs, save filled PDF
5. **Batch PDF Converter** - Convert multiple PDFs to JPG/PNG using pdfjs canvas rendering, download as ZIP
6. **Bulk PDF Compression** - Reuse CompressPdf logic for multiple files, output ZIP
7. **PDF Bookmark Editor** - Read/display outline with pdfjs, allow add/remove, rebuild with pdf-lib
8. **Add PDF Permissions** - Use pdf-lib to set document permissions (no-print, no-copy flags)
9. **Digital Signature Validator** - Parse PDF for signature fields, display certificate info

### Word Tools (5 new)
1. **Word to JPG/PNG** - Convert DOCX to HTML via mammoth, render HTML to canvas, export images
2. **Word Splitter** - Parse DOCX via mammoth, split by headings into separate HTML files, ZIP output
3. **Word Page Extractor** - Similar to splitter but user selects which sections to extract
4. **Word Compressor** - Read DOCX as ZIP (jszip), recompress images inside, output smaller DOCX

### PowerPoint Tools (3 new)
1. **PPT to Images** - Read PPTX as ZIP, extract slide images/render slide XML to canvas, output JPG/PNG
2. **PPT Splitter** - Read PPTX via jszip, split slides into separate PPTX files
3. **PPT Compressor** - Read PPTX via jszip, recompress embedded images, output smaller file

## Files to Create (18 new pages)
- `src/pages/RemoveWatermarkPdf.tsx`
- `src/pages/ReplaceTextPdf.tsx`
- `src/pages/HighlightPdf.tsx`
- `src/pages/FillPdfForms.tsx`
- `src/pages/BatchPdfConverter.tsx`
- `src/pages/BulkPdfCompression.tsx`
- `src/pages/PdfBookmarkEditor.tsx`
- `src/pages/AddPdfPermissions.tsx`
- `src/pages/DigitalSignatureValidator.tsx`
- `src/pages/WordToJpg.tsx`
- `src/pages/WordToPng.tsx`
- `src/pages/WordSplitter.tsx`
- `src/pages/WordPageExtractor.tsx`
- `src/pages/WordCompressor.tsx`
- `src/pages/PptToImages.tsx`
- `src/pages/PptSplitter.tsx`
- `src/pages/PptCompressor.tsx`

## Files to Update
- `src/App.tsx` - Add 17 lazy imports + routes
- `src/lib/toolCategories.ts` - Add tools to categories, add new PowerPoint category
- `src/lib/seoConfig.ts` - Add SEO entries for all new tools
- `src/index.css` - Add color tokens for new tools
- `src/components/StatsBar.tsx` - Update count to 73+

## Shared Patterns
Every tool page follows the same architecture:
1. Uses `ToolPageLayout` wrapper (provides breadcrumb, SEO, header)
2. Uses `FileUploadZone` for file input
3. Uses `ProcessingView` for progress
4. Uses `DownloadResult` or `DownloadResultFile` for output
5. Includes `HowToUseSection`, `FAQSection`, `RelatedToolsGrid` at bottom

