import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Instagram Story Maker",
  slug: "instagram-story-maker",
  category: "Image Editing",
  description: "Turn a picture into a 1080 x 1920 story with a colour overlay and up to four wrapped texts",
  tier: "free",
  keywords: ["instagram story maker", "story size", "1080x1920", "9:16 picture", "story text", "story overlay"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device. Nothing is sent to Instagram; you post the saved file yourself." },
    { q: "What size is the result?", a: "Always 1080 x 1920 pixels, the 9:16 shape of a story." },
    { q: "My picture is not 9:16. What happens to it?", a: "Fill the story trims the sides (or the top and bottom) until the shape fits, and Part to keep chooses which part stays: 0 keeps the left or top, 50 the middle, 100 the right or bottom. Show whole picture scales the picture to fit and fills the rest with a colour you choose. The picture is never stretched." },
    { q: "What if my picture is small?", a: "It is enlarged to fill 1080 x 1920, and the result note says by how much. Enlarging adds no detail, so a small picture looks soft." },
    { q: "How does the text work?", a: "You can add up to four texts in three sizes. Each is white with a soft shadow, centred, and wrapped onto new lines so it never runs off the sides. Down in % sets how far down its middle sits. A text that would reach past the top or bottom is refused with the reason." },
    { q: "Where should I keep text away from?", a: "Instagram places its own buttons and your profile name over the top and bottom of a story, so text close to those edges can be covered." },
    { q: "Which file type is saved?", a: "PNG, which stores every pixel exactly, or JPG at quality 92, which is smaller. Camera details stored in the original file are not copied." },
  ],
  howToSteps: ["Add a picture", "Choose how it fits, a colour overlay and your texts", "Press Make story and download the result"],
  related: ["add-text-to-photo", "image-resizer", "image-cropper"],
  privacy: "local",
  input: {accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50},
  output: { mime: "image/png", fileName: "story.png", label: "PNG or JPG" },
};

export default config;
