import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Rotator",
  slug: "image-rotator",
  category: "Image Editing",
  description: "Turn pictures a quarter turn right or left, or upside down, without changing a pixel",
  tier: "free",
  keywords: ["rotate","turn","90 degrees","sideways","image","photo"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "Does turning lower the quality?", a: "The turn itself moves each pixel to its new place without changing it. Saved as PNG the result is exact. Saved as JPG the picture is compressed again at quality 92, which loses a little detail." },
    { q: "Can I turn by other angles?", a: "No. This tool makes quarter turns only, because any other angle needs the pixels to be recalculated and leaves empty corners." },
    { q: "My photo already looks sideways. Which way is it turned?", a: "The picture is first read the way it is meant to be seen, with any turn note from the camera applied, and your turn is added to that. The preview shows the result." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Choose the turn and check the preview","Press Rotate and download the result"],
  related: ["image-flipper","image-orientation-fixer","image-cropper"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "rotated.png", label: "JPG or PNG" },
};

export default config;
