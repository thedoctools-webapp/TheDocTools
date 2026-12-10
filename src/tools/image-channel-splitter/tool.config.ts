import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "RGB Channel Splitter",
  slug: "image-channel-splitter",
  category: "Advanced Image",
  description: "Save the red, green, blue or transparency channel of a picture on its own",
  tier: "free",
  keywords: ["channel","rgb","split","red","green","blue","alpha","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What is a channel?", a: "Every pixel stores how much red, green and blue it has, and sometimes how see-through it is (alpha). A channel is one of those values for the whole picture." },
    { q: "Colour or grey?", a: "In its own colour shows the channel as shades of red, green or blue. As grey shows the same values from black (none) to white (full), which is easier to compare." },
    { q: "What do I get with All channels?", a: "A ZIP with one picture per channel: red, green and blue, plus alpha when the picture has see-through areas." },
    { q: "Why is the result a PNG?", a: "PNG stores every pixel exactly, so the result is not blurred by a second round of JPG compression. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Choose the channel and how to show it","Press Split channels and download the result"],
  related: ["image-histogram","image-color-inverter","image-gamma"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "channel.png" },
};

export default config;
