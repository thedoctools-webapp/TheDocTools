import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Format Detector",
  slug: "image-format-detector",
  category: "Image Utilities",
  description: "Read the real type of a picture file from its content and see whether its name matches",
  tier: "free",
  keywords: ["format","detect","file type","identify","extension","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The file is read in your browser and never leaves your device." },
    { q: "Can I add a file that is not named like a picture?", a: "Yes. Any file can be added, whatever its name, because the name is exactly what cannot be trusted." },
    { q: "How is the type found?", a: "From the first bytes of the file, where every picture type writes its own signature. The file name and the type your device reports are not trusted; they are only compared with what was found." },
    { q: "Which types are recognised?", a: "PNG, JPG, GIF, BMP, WebP, TIFF, ICO, HEIC, AVIF, SVG, Photoshop (PSD), JPEG XL and JPEG 2000. Anything else is reported as unknown, with its first bytes shown." },
    { q: "What else does the report show?", a: "The pixel size, the number of frames, whether the file is animated and whether it says it holds see-through areas, each only when the file's header states it. Nothing is guessed." },
    { q: "Why would the name not match?", a: "A file can be renamed without being converted. A PNG renamed to photo.jpg is still a PNG, and some programs then refuse to open it." },
    { q: "Does a matching signature mean the file is undamaged?", a: "No. Only the start of the file is read. A file can have a correct start and still be cut off or damaged further in." },
  ],
  howToSteps: ["Add one file","Press Detect format","Read the report on screen or download it as CSV"],
  related: ["image-converter","image-metadata-viewer","image-transparency-checker"],
  privacy: "local",
  input: { accept: "*", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "text/csv", fileName: "file-type.csv" },
};

export default config;
