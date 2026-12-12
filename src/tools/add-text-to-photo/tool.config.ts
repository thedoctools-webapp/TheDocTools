import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Add Text to Photo",
  slug: "add-text-to-photo",
  category: "Image Editing",
  description: "Put a caption or quote on a picture, with wrapping, size, colour, position and a shadow or outline",
  tier: "free",
  keywords: ["add text to photo", "caption on picture", "text on image", "write on photo", "photo quote", "text overlay"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "How do I place the text?", a: "Click or tap the preview to put the middle of the text there, or type the position across and down in percent. 50 and 50 is the middle of the picture." },
    { q: "What happens with long text?", a: "It is wrapped onto new lines at the width you set under Longest line, and you can press Enter for a line break of your own. Text that would still reach past an edge is refused with the reason, so words are never cut off." },
    { q: "Why is the size a percentage?", a: "The letter height is a share of the picture's width, so the text looks the same in the preview and in the saved picture whatever the picture's size." },
    { q: "Which typefaces can I use?", a: "Sans-serif, serif or monospace, in regular, bold or italic. The letters are drawn with a typeface installed on your device, so the exact shapes can differ slightly between devices." },
    { q: "Is the rest of the picture changed?", a: "No. Pixels the text, its shadow or its outline do not touch are kept exactly. Saved as JPG the picture is compressed again at quality 92, which loses a little detail everywhere." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
  ],
  howToSteps: ["Add a picture", "Type the text, then set its size, colour and position", "Press Add text and download the result"],
  related: ["image-watermark-previewer", "instagram-story-maker", "image-border"],
  privacy: "local",
  input: {accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50},
  output: { mime: "image/png", fileName: "text.png", label: "JPG or PNG" },
};

export default config;
