import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Orientation Fixer",
  slug: "image-orientation-fixer",
  category: "Advanced Image",
  description: "Save a sideways photo upright so it looks right everywhere",
  tier: "free",
  keywords: ["orientation","rotate","sideways","exif","upright","photo"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "Why do some photos show sideways?", a: "Phones and cameras often store the photo as the sensor saw it and add a note saying how to turn it. Apps that ignore the note show the photo sideways or upside down." },
    { q: "What does this tool do?", a: "It reads that note, redraws the photo the right way up and saves it without the note, so every app shows it the same. You can add a quarter or half turn of your own." },
    { q: "What if my photo has no such note?", a: "The tool tells you so. Choose an extra turn to rotate it yourself." },
    { q: "Does the quality change?", a: "A JPG is saved again as a high-quality JPG, which changes it very slightly. Other types are saved as PNG without loss." },
    { q: "Is anything else removed?", a: "Yes. The saved copy has none of the original's stored details, such as camera model, date and location." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more photos","Add an extra turn if you want one","Press Fix orientation and download the result"],
  related: ["image-rotator","image-flipper","remove-image-metadata"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/jpeg", fileName: "upright.jpg", label: "JPG or PNG" },
};

export default config;
