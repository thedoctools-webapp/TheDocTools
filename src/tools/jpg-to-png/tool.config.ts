import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JPG to PNG",
  slug: "jpg-to-png",
  category: "Image Conversion",
  description: "Save JPG pictures as PNG files that store every pixel exactly",
  tier: "free",
  keywords: ["jpg","png","convert","image","jpg to png","picture"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What if my file is not really a JPG?", a: "The tool reads the content of each file, not its name. A file of another type, even one named like a JPG, is refused with a message that says what it really is. Use Image Converter for other types." },
    { q: "Does converting to PNG improve the picture?", a: "No. Detail the JPG lost stays lost, and JPG has no see-through areas, so the PNG has none either. The PNG stores the picture as it looks now, exactly, and is usually much larger." },
    { q: "Is a photo taken sideways turned upright?", a: "Yes. A turn note stored by the camera is applied, so the result looks the way the photo is meant to be seen." },
    { q: "Are camera details copied?", a: "No. Details stored in the original file, such as camera model, date and place, are not copied to the new file." },
  ],
  howToSteps: ["Add one or more JPG pictures","Press Convert","Download the PNG file, or a ZIP when you added several"],
  related: ["image-converter","webp-to-png","jpg-to-webp"],
  privacy: "local",
  input: { accept: ".jpg,.jpeg,image/jpeg", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "converted.png" },
};

export default config;
