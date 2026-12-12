import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Background Blur",
  slug: "image-background-blur",
  category: "Image Editing",
  description: "Blur the outer part of a picture and keep an oval in the middle sharp",
  tier: "free",
  keywords: ["background","blur","focus","depth","bokeh","portrait","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "Does it find the person or object in my photo?", a: "No. It keeps an oval in the middle of the picture sharp and blurs everything outside it. It works best when the subject is centred." },
    { q: "What do the settings do?", a: "Strength is the spread of the blur in pixels. Sharp area is the oval's width and height as a share of the picture. Soft edge lets the blur fade in gradually instead of starting at a hard line." },
    { q: "Is the preview exact?", a: "The preview runs the same calculation on a small copy of your first picture. The saved file is made from the full-size picture, so fine detail can differ slightly." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Set the strength and the sharp area and watch the preview","Press Blur background and download the result"],
  related: ["blur-image","remove-background","image-cropper"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "focus.png", label: "JPG or PNG" },
};

export default config;
