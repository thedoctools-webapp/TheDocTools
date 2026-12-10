import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Metadata Viewer",
  slug: "image-metadata-viewer",
  category: "Image Optimization",
  description: "See the hidden information in a picture: where and when it was taken, the camera, the author and more",
  tier: "free",
  keywords: ["metadata", "exif", "info", "properties", "gps", "camera", "image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does it show?", a: "For JPG, PNG and WebP files: the place the photo was taken, dates, camera maker, model, lens and settings, author and copyright, comments and text notes, and the size of every hidden block in the file, including ones whose content is not decoded." },
    { q: "Does it show where a photo was taken?", a: "Yes, when the file stores it. The latitude and longitude are shown as numbers you can paste into a map. Nothing is looked up online." },
    { q: "What about other picture types?", a: "GIF, BMP, HEIC and other types show their real type, size and pixel size only. Their hidden information is not read, and the report says so rather than claiming there is none." },
    { q: "Why are some details missing?", a: "Only what the file stores can be shown. Pictures from messaging apps and social networks usually arrive with this information already removed." },
    { q: "Is every field decoded?", a: "No. The common fields are. Camera maker notes, XMP and IPTC are reported as blocks with their size but not decoded." },
    { q: "How do I remove this information?", a: "Use Remove Image Metadata, which takes it out without changing the picture." },
  ],
  howToSteps: ["Add one picture", "Press View metadata", "Read the table on screen or download it as CSV"],
  related: ["remove-image-metadata", "image-format-detector", "image-dpi-checker"],
  privacy: "local",
  input: { accept: "image/*", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "text/csv", fileName: "picture-information.csv" },
};

export default config;
