

# New Image Tools + Mega Menu Navigation

## What We're Building

5 new image tools and a mega menu dropdown in the header that organizes all 35+ tools into categorized columns.

---

## New Tool Pages

All 5 tools use Canvas API for browser-side processing, following the same pattern as `ImageConverter.tsx`.

### 1. Image Resizer (`/image-resizer`)
- Upload image, pick from social media presets (Instagram Post 1080x1080, Story 1080x1920, YouTube Thumbnail 1280x720, Twitter Header 1500x500, LinkedIn Banner 1584x396, Facebook Cover 820x312)
- Custom width/height with lock aspect ratio toggle
- Canvas resize + download

### 2. Remove Background (`/remove-background`)
- Upload image, use Canvas + simple color-threshold algorithm for light backgrounds
- For complex backgrounds: use a tolerance slider that removes similar colors to the corners
- Show before/after preview side by side
- Download transparent PNG

### 3. Add Text to Photo (`/add-text-to-photo`)
- Upload image, render on canvas
- Text input with font size, color picker, bold/italic toggles
- Draggable text position (click canvas to place)
- Font family selector (system fonts)
- Download result

### 4. Photo Collage Maker (`/photo-collage`)
- Upload 2-9 images
- Grid layout presets: 2x1, 2x2, 3x3, 1+2, 1+3
- Gap/padding slider, background color picker
- Render all images into a single canvas
- Download combined image

### 5. Instagram Story Maker (`/instagram-story-maker`)
- Fixed 1080x1920 canvas
- Upload background image (auto-crop to fit)
- Add text overlays with preset styles (bold caption, subtitle, hashtag)
- Gradient overlay options
- Download as PNG

---

## Mega Menu for Header

Replace the simple "PDF TOOLS" link with a hover-triggered mega menu dropdown:

**Structure:**
- Desktop: hovering "ALL TOOLS" opens a full-width dropdown with categorized columns
- Categories as column headers: Organize PDF, Optimize PDF, Convert to PDF, Convert from PDF, Edit PDF, PDF Security, Image Tools
- Each tool shows icon + title, links to its page
- Mobile: collapsible accordion sections in the mobile menu

**Implementation:**
- Use Radix `NavigationMenu` (already installed) for accessible hover dropdown
- Reuse the `categories` array from `ToolGrid.tsx` by extracting it to a shared `src/lib/toolCategories.ts`

---

## Files to Create
1. `src/pages/ImageResizer.tsx`
2. `src/pages/RemoveBackground.tsx`
3. `src/pages/AddTextToPhoto.tsx`
4. `src/pages/PhotoCollage.tsx`
5. `src/pages/InstagramStoryMaker.tsx`
6. `src/lib/toolCategories.ts` — shared categories array used by ToolGrid + MegaMenu

## Files to Modify
1. `src/App.tsx` — add 5 new lazy routes
2. `src/components/ToolGrid.tsx` — import categories from shared file, add 5 new tools to Image Tools category
3. `src/components/Header.tsx` — replace "PDF TOOLS" link with mega menu using NavigationMenu
4. `src/index.css` — add 5 new tool color variables

---

## Tool Color Additions (index.css)
```
--tool-image-resize: 199 89% 48%;
--tool-remove-bg: 340 82% 52%;
--tool-add-text: 25 95% 53%;
--tool-collage: 262 83% 58%;
--tool-story-maker: 330 80% 60%;
```

## ToolGrid New Entries (Image Tools category)
```
Image Resizer — "Resize for Instagram, YouTube, Twitter & more"
Remove Background — "Cut out subject from photo instantly"  
Add Text to Photo — "Add captions, quotes & text overlays"
Photo Collage — "Combine photos into grid layouts"
Instagram Story Maker — "Design 1080x1920 stories with templates"
```

