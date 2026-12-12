import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Converter",
  slug: "image-converter",
  category: "Image Conversion",
  description: "Convert a picture to JPG, PNG, WebP, GIF, BMP or ICO, with HEIC photos accepted too",
  tier: "free",
  keywords: ["image converter", "convert image", "jpg", "png", "webp", "gif", "bmp", "ico", "heic", "picture"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF, BMP and Apple HEIC photos in every browser, plus AVIF, ICO and TIFF where your browser can open them. The tool reads the content of each file, not its name, and tells you when the browser cannot open a type. SVG drawings have their own tools, SVG to PNG and SVG to JPG." },
    { q: "Why is my file refused as already being that type?", a: "Saving a JPG as JPG again loses detail, and saving a PNG as PNG changes nothing. Choose another type, or use Image Compressor to make the file smaller." },
    { q: "What does quality mean?", a: "A number from 1 to 100 used for JPG and WebP. Higher keeps more detail and makes a larger file. PNG, BMP, GIF and ICO have no quality setting." },
    { q: "What happens to see-through areas?", a: "PNG, WebP and ICO keep them. JPG and BMP cannot hold them, so they are laid over the background colour you type. GIF knows only fully see-through or fully solid pixels, so pixels less than half solid become see-through." },
    { q: "What are the limits of GIF and ICO?", a: "A GIF holds at most 256 colours, so a photo is reduced to its best-fitting 256 and the result line says so. An ICO picture is at most 256 pixels wide and high, so a larger picture is made smaller to fit. Animated files give their first frame only." },
    { q: "Are camera details copied?", a: "No. Details stored in the original file, such as camera model, date and place, are not copied to the new file." },
  ],
  howToSteps: ["Add one or more pictures", "Choose the type to convert to, and the quality or background colour when the type has them", "Press Convert and download the file, or a ZIP when you added several"],
  related: ["heic-to-jpg", "image-compressor", "image-resizer"],
  privacy: "local",
  input: {accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp,.heic,.heif,.avif,.ico,.tif,.tiff,image/heic,image/heif,image/avif,image/x-icon,image/tiff", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true},
  output: { mime: "image/png", fileName: "converted.png", label: "JPG, PNG, WebP, GIF, BMP or ICO" },
};

export default config;
