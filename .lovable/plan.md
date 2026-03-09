
# All-in-One Image Converter Tool

## Overview
Create a new `ImageConverter` page that consolidates all image format conversions into a single unified tool, similar to ImageForge. Users upload images and choose their target format from multiple supported options.

## Supported Formats
- **Input**: JPG, PNG, WEBP, GIF, BMP, TIFF, AVIF, ICO
- **Output**: JPG, PNG, WEBP, GIF, BMP, TIFF, AVIF, ICO

## Implementation

### New Files
1. **`src/pages/ImageConverter.tsx`** — Main all-in-one converter page
   - Multi-file upload with drag & drop
   - Format selector dropdown/buttons for target format
   - Quality slider for lossy formats (JPG, WEBP)
   - Batch processing with progress
   - Individual & bulk download (zip for multiple)

### Components Used
- `ToolPageLayout` — page wrapper with header/footer
- `FileUploadZone` — drag & drop upload
- `ProcessingView` — progress animation
- Existing UI components (Button, Select, Slider)

### Core Conversion Logic
Uses the Canvas API for browser-based conversion:
```tsx
const canvas = document.createElement("canvas");
const ctx = canvas.getContext("2d");
const img = new Image();
img.src = URL.createObjectURL(file);
await img.decode();
canvas.width = img.width;
canvas.height = img.height;
ctx.drawImage(img, 0, 0);
const dataUrl = canvas.toDataURL(`image/${format}`, quality);
```

**Format Notes:**
- JPG/PNG/WEBP/GIF: Native canvas support
- BMP/TIFF/AVIF/ICO: Use polyfill libraries or limited browser support with fallback messaging

### UI Features
- Format grid with icons showing all supported conversions
- Preview thumbnails for uploaded images
- Before/after file size comparison
- Quality preset buttons: "High", "Medium", "Low"
- Batch download as ZIP using jszip (already installed)

### Route Addition
Add to `App.tsx`:
```tsx
<Route path="/image-converter" element={<ImageConverter />} />
```

### ToolGrid Integration
Add to "Convert" or new "Image Tools" category:
```tsx
{ title: "Image Converter", description: "Convert between JPG, PNG, WEBP, GIF & more", icon: ImageIcon, colorClass: "bg-tool-image-convert", href: "/image-converter" }
```

### File Structure
```text
src/pages/ImageConverter.tsx  (new)
src/App.tsx                   (add route)
src/components/ToolGrid.tsx   (add to grid)
src/index.css                 (add tool color)
```
