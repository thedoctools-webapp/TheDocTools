import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JPG Compressor",
  slug: "jpg-compressor",
  category: "Image Optimization",
  description: "Make JPG pictures smaller at the quality you type, and never larger",
  tier: "free",
  keywords: ["jpg", "jpeg", "compress", "reduce", "size", "photo"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does quality mean?", a: "A number from 1 to 100 passed to your browser's JPG writer. Lower makes a smaller file and loses more detail. The right number depends on the picture, so try one, look at the result and adjust." },
    { q: "Can the result be larger than the original?", a: "Not when the file type stays the same. If these settings cannot make the picture smaller, you get the original back unchanged and the result line says so. Only when you ask for a different file type can the new file come out larger, and then both sizes are shown." },
    { q: "Does compressing lose detail?", a: "Yes. A JPG is compressed again, and JPG compression always loses some detail, even at 100. Keep the original if you may need it." },
    { q: "Can I make the picture smaller in pixels too?", a: "Yes. Type the longest side you want in pixels and the picture is scaled down to fit, keeping its shape. 0 keeps the size. A picture is never made larger." },
    { q: "Is the camera information kept?", a: "No. Camera details, location and other hidden information are not carried over, and a sideways photo is saved upright. If nothing could be made smaller and the original is returned, it is returned exactly as it was, hidden information included." },
    { q: "What if my file is not really a JPG?", a: "The tool reads the content of each file, not its name. A file of another type is refused with a message that says what it really is. Use Image Compressor for PNG and WebP files." },
  ],
  howToSteps: ["Add up to 20 JPG pictures", "Type the quality and, if you like, the longest side in pixels", "Press Compress and download the result"],
  related: ["image-compressor", "png-compressor", "webp-compressor"],
  privacy: "local",
  input: { accept: ".jpg,.jpeg,image/jpeg", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/jpeg", fileName: "compressed.jpg" },
};

export default config;
