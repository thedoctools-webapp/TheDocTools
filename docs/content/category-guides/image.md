# How to pick an image tool

A decision guide for the DocTools Image category hub.

## Start with the outcome

| Outcome | Pick |
|---|---|
| Shrink JPG, PNG, or WebP file size | Image compressor |
| Change dimensions to a spec | Image resizer |
| Move from PNG to smaller WebP | PNG to WebP |
| Get a JPG from an iPhone HEIC | HEIC to JPG |
| Need transparency from a JPG | JPG to PNG |
| Need a smaller version of a PNG | PNG to JPG |
| Reverse a WebP to legacy format | WebP to PNG |

## Decision rules

1. **Resize before you compress.** Extra pixels waste every byte you later
   save with compression.
2. **Pick the format for the job.** Photos: JPG or WebP. Graphics with
   transparency: PNG or WebP lossless. Vector art: SVG.
3. **Lossy vs lossless.** Use lossy for final web delivery. Use lossless
   when the image will be re-edited, printed, or archived.
4. **Batch when you can.** All DocTools image tools accept multi-file drops
   and emit a ZIP.

## Anti-patterns

- Do not upscale a small JPG; you cannot recover detail that was never there.
- Do not repeatedly re-save JPGs; each pass stacks generation loss.
- Do not convert a photo to PNG for the web; it inflates the file with no
  visible benefit.
