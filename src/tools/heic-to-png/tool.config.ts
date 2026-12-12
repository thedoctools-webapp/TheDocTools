import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HEIC to PNG",
  slug: "heic-to-png",
  category: "Image Conversion",
  description: "Turn Apple HEIC photos into PNG files in any browser, with every decoded pixel stored exactly",
  tier: "free",
  keywords: ["heic to png", "heic", "heif", "iphone photo", "convert heic", "png", "apple"],
  faq: [
    { q: "Is my photo uploaded?", a: "No. The photo is decoded and converted in your browser and never leaves your device." },
    { q: "Does this work in Chrome, Edge and Firefox?", a: "Yes. The tool brings its own HEIC reader, so it does not depend on the browser being able to open HEIC photos. The reader is loaded the first time you convert a photo." },
    { q: "Why is the PNG so much larger than the HEIC?", a: "PNG stores every pixel exactly, while HEIC throws detail away to stay small. A photo usually becomes several times larger. Choose HEIC to JPG when you need a small file." },
    { q: "Is the photo turned the right way up, and are see-through areas kept?", a: "Yes to both. A turn stored in the HEIC file is applied, and see-through areas stay see-through." },
    { q: "What about Live Photos, bursts and files with several pictures?", a: "The main picture is converted and the result line says how many pictures the file holds." },
    { q: "Are camera details and wide colour kept?", a: "No. Camera model, date and place are not copied. Colours are converted to ordinary 8-bit colour, so a photo taken in a wide colour range or HDR can look slightly less vivid, and the colour profile is not copied." },
    { q: "How large can a photo be?", a: "Up to 50 million pixels and 50 MB. Writing a PNG of a large photo takes a while and needs a lot of memory, and can fail on a phone." },
  ],
  howToSteps: ["Add one or more HEIC photos", "Press Convert", "Download the PNG file, or a ZIP when you added several"],
  related: ["heic-to-jpg", "image-converter", "png-compressor"],
  privacy: "local",
  input: {accept: ".heic,.heif,image/heic,image/heif", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true},
  output: { mime: "image/png", fileName: "converted.png" },
};

export default config;
