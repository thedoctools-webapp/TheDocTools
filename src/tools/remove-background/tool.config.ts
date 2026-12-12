import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Background",
  slug: "remove-background",
  category: "Image Editing",
  description: "Make a plain, evenly coloured background see-through by colour and tolerance, and save the picture as PNG",
  tier: "free",
  keywords: ["remove background", "transparent background", "background remover", "make background transparent", "remove white background", "png cutout"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "Does it recognise people or objects?", a: "No. It removes one colour and the colours close to it. It works well on a plain, evenly coloured background such as a white wall, a studio backdrop or a flat colour behind a logo. A busy background, or one that shares its colour with the subject, needs a photo editor." },
    { q: "How is the background colour found?", a: "By default it is the colour most of the picture's outer edge has. You can also choose the colour yourself, by typing it or by clicking the background in the preview." },
    { q: "What does Tolerance do?", a: "It sets how far a colour may differ from the background colour and still be removed, from 1 to 100. Raise it when shadows or uneven areas stay behind, lower it when parts of the subject disappear. The preview shows the effect before you run the tool." },
    { q: "What is the difference between the two Remove choices?", a: "Areas touching the border removes the background colour only where it is connected to the picture's edge, so the same colour enclosed by the subject stays. That colour everywhere removes every matching pixel, which is what you want for the gaps inside letters or between branches." },
    { q: "Is the removed background still in the file?", a: "No. Removed pixels are stored as plain see-through with no colour under them, and details stored in the original file, such as camera model and place, are not copied." },
    { q: "Which file type is saved?", a: "Always PNG, because JPG cannot hold see-through areas. The pixels that stay are kept exactly." },
  ],
  howToSteps: ["Add a picture with a plain background", "Check the preview and adjust the tolerance or the colour", "Press Remove background and download the PNG"],
  related: ["image-transparency-checker", "image-converter", "image-cropper"],
  privacy: "local",
  input: {accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50},
  output: { mime: "image/png", fileName: "no-background.png" },
};

export default config;
