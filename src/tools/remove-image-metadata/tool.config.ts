import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Image Metadata",
  slug: "remove-image-metadata",
  category: "Image Optimization",
  description: "Take location, camera details and other hidden information out of JPG, PNG and WebP files without touching the picture",
  tier: "free",
  keywords: ["metadata", "exif", "remove", "strip", "privacy", "gps", "location"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What is removed?", a: "EXIF (camera maker and model, dates, the place the photo was taken, the small preview copy), XMP and IPTC (editing history, captions, author), comments, text notes and private data added by programs, and anything stored after the end of the picture. The result line lists what was found in each file." },
    { q: "Does the picture lose quality?", a: "No. The picture data is copied byte for byte and never compressed again. Only the hidden blocks around it are left out." },
    { q: "Why is one small marker kept?", a: "Phones store sideways photos with a marker that tells programs to turn them. Without it the photo would appear on its side, so that one marker is kept. It holds a number from 1 to 8 and nothing else." },
    { q: "Is the colour profile removed?", a: "No. It makes colours look right and says nothing about you, so it stays." },
    { q: "How can I check the result?", a: "Open the clean file in Image Metadata Viewer. It should show no location and no camera details." },
    { q: "Which files are supported?", a: "JPG, PNG and WebP, judged by their content. Other types are refused rather than passed through unchanged." },
    { q: "Does this hide what is visible in the picture?", a: "No. A street sign, a face or a screen in the photo is part of the picture itself and is not changed." },
  ],
  howToSteps: ["Add up to 20 JPG, PNG or WebP pictures", "Press Remove metadata", "Read what was removed and download the clean files"],
  related: ["image-metadata-viewer", "image-compressor", "image-format-detector"],
  privacy: "local",
  input: { accept: ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/jpeg", fileName: "clean.jpg", label: "Same type as the original" },
};

export default config;
