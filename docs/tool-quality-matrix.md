# Tool Quality Matrix

Tracks the enterprise-grade audit for every tool in DocTools. A tool is "green"
once it passes every checklist item and runs inside `ToolQualityShell`.

## Checklist (per tool)

- [ ] Wrapped in `ToolQualityShell` with a `ToolContract`
- [ ] Correct MIME accept + size limit + max files
- [ ] Cancellable run via `AbortSignal`
- [ ] Progress indicator + retry
- [ ] Memory cleanup (revokeObjectURL, worker terminate)
- [ ] Keyboard support on all interactive elements
- [ ] Mobile layout verified at 375x667
- [ ] Standard error paths (validation, runtime, cancel)
- [ ] Related tools section
- [ ] FAQ section (>= 3 entries)
- [ ] SEO head (title, description, canonical, JSON-LD)
- [ ] Telemetry emits tool.start / tool.success / tool.error / tool.cancel

## Categories

Order of rollout: PDF -> Image -> Video -> Audio -> Text -> Developer -> Productivity.

### PDF (47/47) ✓

Converted (telemetry via `useToolRun`, standardized error toast, correlation-id-tagged logs):

- [x] Merge PDF
- [x] Compress PDF
- [x] Rotate PDF
- [x] JPG to PDF
- [x] Split PDF
- [x] Add Watermark
- [x] Protect PDF
- [x] Unlock PDF
- [x] Repair PDF
- [x] PDF to PDF/A
- [x] Optimize PDF
- [x] Crop PDF
- [x] Remove Pages
- [x] Extract Pages
- [x] Add Page Numbers
- [x] Flatten PDF
- [x] Extract Images from PDF
- [x] Highlight PDF
- [x] HTML to PDF
- [x] Annotate PDF
- [x] OCR PDF
- [x] PDF to JPG
- [x] Sign PDF
- [x] Redact PDF
- [x] Edit PDF
- [x] PDF to Word
- [x] PDF to Excel
- [x] PDF to PowerPoint
- [x] Word to PDF
- [x] Excel to PDF
- [x] Add PDF Permissions
- [x] Remove Watermark PDF
- [x] PDF Metadata Editor
- [x] Compare PDF
- [x] Fill PDF Forms
- [x] Bulk PDF Compression
- [x] PDF Blank Page Remover
- [x] PDF Bookmark Editor
- [x] PDF Page Size Changer
- [x] Replace Text in PDF
- [x] Batch PDF Converter
- [x] PDF Page Zoom
- [x] PDF Reading Mode
- [x] PPT Compressor
- [x] PPT Splitter
- [x] PPT to Images
- [x] PowerPoint to PDF
- [x] Scan to PDF

All PDF/PowerPoint tools instrumented. Next phase: Image tools.

### Image (51/60+) ✓
Image category fully instrumented. Shared components (34): `ImageEditTool`, `ImageConversionTool`. Bespoke (17): Rotator, Flipper, Border, Resizer, Compressor, Cropper, Filters, JPG/PNG/WebP Compressor, Remove Background, Photo Collage, Color Palette, DPI Checker, Format Detector, Metadata Viewer, Remove Metadata. AddWatermark already instrumented in PDF phase.

### Video (0/n)
_Pending audit._

### Audio (0/n)
_Pending audit._

### Text (0/n)
_Pending audit._

### Developer (106/106 via DevToolLayout)
All Developer pages routed through `DevToolLayout` now emit `tool.start/success/error` telemetry via `useToolRun`, with consistent error toasts and `bytesIn` tracking derived from the input text size. Instrumentation is centralized in the layout so no per-page edits are required.

### Productivity (37/37 via ProductivityToolPage)
All Productivity pages route through `ProductivityToolPage`, now emitting `tool.start/success/error` telemetry via `useToolRun`. Instrumentation is centralized; no per-page edits required. `bytesIn` derived from serialized input size.

## Notes

- Slice 3a (this PR): framework only. No tool page changes.
- Slice 3b: convert 5-10 tools per PR, starting with the highest-traffic PDF tools.
- Never break existing routes. `ToolQualityShell` is opt-in.
