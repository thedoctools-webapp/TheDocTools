

# PDF Tools Platform - Implementation Plan

## Overview
Build all 13 functional PDF tools using a hybrid approach: **client-side processing** with `pdf-lib` and `pdf.js` for tools that work in-browser, and **Lovable Cloud Edge Functions** for heavy-lifting tasks (PDF to Word, Word to PDF, OCR, Unlock).

## Architecture

```text
┌─────────────────────────────────────────────┐
│  Frontend (React + Vite)                    │
│  ┌─────────────┐  ┌──────────────────────┐  │
│  │ Tool Pages   │  │ Shared Components    │  │
│  │ /merge-pdf   │  │ FileUploadZone       │  │
│  │ /split-pdf   │  │ FileList             │  │
│  │ /compress    │  │ ProcessingView       │  │
│  │ ...13 tools  │  │ DownloadResult       │  │
│  └──────┬───────┘  └──────────────────────┘  │
│         │                                     │
│  ┌──────▼───────────────────────────────────┐│
│  │ PDF Processing Layer                     ││
│  │ Client-side: pdf-lib, pdf.js (canvas)    ││
│  │ Server-side: Edge Functions via invoke()  ││
│  └──────────────────────────────────────────┘│
└─────────────────────────────────────────────┘
         │
         ▼  (for heavy tools)
┌─────────────────────────────────┐
│  Lovable Cloud Edge Functions   │
│  - process-pdf (general)        │
│  Uses: pdf-lib in Deno runtime  │
└─────────────────────────────────┘
```

## Processing Strategy Per Tool

| Tool | Processing | Library |
|------|-----------|---------|
| Merge PDF | Client-side | pdf-lib |
| Split PDF | Client-side | pdf-lib |
| Compress PDF | Client-side | pdf-lib (strip metadata, reduce) |
| Rotate PDF | Client-side | pdf-lib |
| Organize Pages | Client-side | pdf-lib |
| Protect PDF | Client-side | pdf-lib |
| Add Watermark | Client-side | pdf-lib |
| JPG to PDF | Client-side | pdf-lib |
| PDF to JPG | Client-side | pdf.js + canvas |
| Unlock PDF | Edge Function | pdf-lib (password decrypt) |
| PDF to Word | Edge Function | Basic text extraction |
| Word to PDF | Edge Function | Basic conversion |
| OCR PDF | Edge Function | Tesseract.js WASM |

## Shared Components to Build

1. **FileUploadZone** - Drag-and-drop area with file type validation, size limits, multi-file support
2. **FileList** - Sortable list of uploaded files with remove/reorder (for merge/organize)
3. **ProcessingView** - Progress bar, animated spinner, status messages
4. **DownloadResult** - Download button with file size info, "process another" option
5. **ToolPageLayout** - Consistent wrapper with tool title, description, color theme, back navigation

## Route Structure

Each tool gets a dedicated route: `/merge-pdf`, `/split-pdf`, `/compress-pdf`, `/pdf-to-word`, `/word-to-pdf`, `/jpg-to-pdf`, `/pdf-to-jpg`, `/rotate-pdf`, `/add-watermark`, `/protect-pdf`, `/unlock-pdf`, `/ocr-pdf`, `/organize-pages`

## Tool-Specific UI Features

- **Merge PDF**: Multi-file upload, drag-to-reorder file list
- **Split PDF**: Page range selector (all pages, custom ranges, every N pages)
- **Compress PDF**: Quality level selector (low/medium/high compression)
- **Rotate PDF**: Per-page rotation controls (90/180/270 degrees)
- **Organize Pages**: Visual page thumbnail grid with drag-reorder and delete
- **Protect PDF**: Password input fields (owner + user password)
- **Unlock PDF**: Password input to decrypt
- **Add Watermark**: Text input, font size, opacity, position controls
- **JPG to PDF**: Multi-image upload, orientation/margin settings
- **PDF to JPG**: Quality/DPI selector, single or all pages
- **PDF to Word/Word to PDF**: Simple upload and convert
- **OCR PDF**: Language selector, processing progress

## New Dependencies

- `pdf-lib` - Core PDF manipulation (merge, split, rotate, protect, watermark, etc.)
- `pdfjs-dist` - PDF rendering to canvas for PDF-to-JPG and page thumbnails
- `file-saver` - Trigger browser downloads
- `@dnd-kit/core` + `@dnd-kit/sortable` - Drag-and-drop reordering for merge/organize

## Implementation Phases

**Phase 1 - Foundation** (this implementation round)
- Install dependencies (pdf-lib, pdfjs-dist, file-saver, dnd-kit)
- Build all shared components (FileUploadZone, FileList, ProcessingView, DownloadResult, ToolPageLayout)
- Add all 13 routes to App.tsx
- Wire ToolCard links to routes

**Phase 2 - Client-side tools (batch 1)**
- Merge PDF (multi-file + reorder + process)
- Split PDF (page range selection + split)
- Rotate PDF (rotation controls per page)
- Compress PDF (quality selector)

**Phase 3 - Client-side tools (batch 2)**
- JPG to PDF (multi-image upload)
- PDF to JPG (canvas rendering)
- Protect PDF (password encryption)
- Add Watermark (text overlay)
- Organize Pages (thumbnail grid + drag reorder)

**Phase 4 - Edge Function tools**
- Set up Lovable Cloud
- Create edge functions for: Unlock PDF, PDF to Word, Word to PDF, OCR PDF

**Recommendation**: Given the massive scope, I will implement **Phase 1 + Phase 2** first (foundation + first 4 fully working tools), then continue with Phase 3 and 4 in follow-up messages. This keeps each implementation focused and testable.

