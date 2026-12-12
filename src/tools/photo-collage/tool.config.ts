import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Photo Collage",
  slug: "photo-collage",
  category: "Image Editing",
  description: "Combine 2 to 12 pictures into one grid, with columns, cell shape, gap, rounded corners and background colour",
  tier: "free",
  keywords: ["photo collage", "collage maker", "combine photos", "photo grid", "picture grid", "merge pictures"],
  faq: [
    { q: "Are my pictures uploaded?", a: "No. The pictures are read and combined in your browser and never leave your device." },
    { q: "How many pictures can I use?", a: "From 2 to 12, up to 50 MB each. Every picture you add gets a cell; none is left out. When the last row is not full it is centred." },
    { q: "How do I change the order?", a: "Pictures fill the cells left to right, top to bottom, in the order of the file list. Use the up and down arrows in the list to move a picture." },
    { q: "Are pictures stretched to fit?", a: "No. Fill the cell trims the same amount from both sides of a picture until it has the cell's shape. Show whole picture scales it down to fit inside the cell and shows the background colour around it." },
    { q: "How large is the result?", a: "The page shows the size in pixels before you run the tool. It is the cell width times the number of columns plus the gaps, up to 40 million pixels in all. A larger layout is refused with the numbers." },
    { q: "Which file type is saved?", a: "PNG, which stores every pixel exactly, or JPG at quality 92, which is much smaller for photos. Camera details stored in the original files are not copied." },
  ],
  howToSteps: ["Add 2 to 12 pictures and put them in order", "Choose columns, cell shape, gap and background", "Press Make collage and download the result"],
  related: ["image-border", "image-resizer", "add-text-to-photo"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 2, maxFiles: 12, maxSizeMb: 50 },
  output: { mime: "image/png", fileName: "collage.png", label: "PNG or JPG" },
};

export default config;
