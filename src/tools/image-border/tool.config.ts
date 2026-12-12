import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Border",
  slug: "image-border",
  category: "Image Editing",
  description: "Add a frame of one colour around pictures, with the width and colour you type",
  tier: "free",
  keywords: ["border","frame","outline","edge","image","photo"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "Does the border cover part of my picture?", a: "No. The border is added outside the picture, so the result is wider and taller by twice the border width and nothing is hidden." },
    { q: "How do I write the colour?", a: "As a hex code such as #1a2b3c, as rgb() or hsl(), or as a CSS colour name such as navy. A colour that cannot be read is refused with a message; nothing is drawn in a colour you did not ask for." },
    { q: "Can the border be see-through?", a: "Yes, when the result is saved as PNG: type a colour with opacity, such as rgb(0 0 0 / 50%). In a JPG see-through areas become white." },
    { q: "Is the preview exact?", a: "The preview shows the border on a small copy of your first picture, scaled to match. A border thinner than one preview pixel is drawn one pixel wide so it stays visible." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type the border width and colour and check the preview","Press Add border and download the result"],
  related: ["image-cropper","image-rotator","photo-collage"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "bordered.png", label: "JPG or PNG" },
};

export default config;
