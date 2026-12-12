import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HEIC to JPG",
  slug: "heic-to-jpg",
  category: "Image Conversion",
  description: "Turn Apple HEIC photos into JPG files in any browser, with the quality you choose",
  tier: "free",
  keywords: ["heic to jpg", "heic", "heif", "iphone photo", "convert heic", "jpg", "apple"],
  faq: [
    { q: "Is my photo uploaded?", a: "No. The photo is decoded and converted in your browser and never leaves your device." },
    { q: "Does this work in Chrome, Edge and Firefox?", a: "Yes. The tool brings its own HEIC reader, so it does not depend on the browser being able to open HEIC photos. The reader is loaded the first time you convert a photo." },
    { q: "What does quality mean?", a: "A number from 1 to 100 passed to your browser's JPG writer. Higher keeps more detail and makes a larger file. JPG always loses some detail, even at 100." },
    { q: "Is the photo turned the right way up?", a: "Yes. A turn stored in the HEIC file is applied, so the JPG looks the way the photo is shown on the phone." },
    { q: "What about Live Photos, bursts and files with several pictures?", a: "The main picture is converted and the result line says how many pictures the file holds. Video and sound of a Live Photo are not in the HEIC file." },
    { q: "Are camera details and wide colour kept?", a: "No. Camera model, date and place are not copied. Colours are converted to ordinary 8-bit colour, so a photo taken in a wide colour range or HDR can look slightly less vivid, and the colour profile is not copied." },
    { q: "How large can a photo be?", a: "Up to 50 million pixels and 50 MB, which covers 48-megapixel phone photos. Photos that large need a lot of memory and can fail on a phone." },
  ],
  howToSteps: ["Add one or more HEIC photos", "Set the quality and press Convert", "Download the JPG file, or a ZIP when you added several"],
  related: ["heic-to-png", "image-converter", "jpg-compressor"],
  privacy: "local",
  input: {accept: ".heic,.heif,image/heic,image/heif", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true},
  output: { mime: "image/jpeg", fileName: "converted.jpg" },
};

export default config;
