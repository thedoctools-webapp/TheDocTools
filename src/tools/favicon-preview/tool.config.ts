import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Favicon Preview",
  slug: "favicon-preview",
  category: "UI / Design Tools",
  description: "See your icon at browser tab, taskbar and home screen sizes on light and dark backgrounds, and check its type, size and shape",
  tier: "free",
  keywords: ["favicon","icon","preview","browser tab","ico","check"],
  faq: [
    { q: "Is my icon uploaded?", a: "No. The file is read in your browser and never leaves your device." },
    { q: "Which sizes are shown?", a: "16, 32, 48, 64 and 180 pixels, plus a browser tab drawn on a light and a dark background." },
    { q: "What does the check report?", a: "The file's real type read from its content, its pixel size, whether it is square, whether it has enough pixels to stay sharp in a tab (32) and as a phone home screen icon (180), and its file size." },
    { q: "Which file types can I add?", a: "ICO, PNG, SVG, GIF, JPG and WebP. An SVG is drawn sharp at every size." },
    { q: "Does this tool make the icon files?", a: "No. It only shows and checks the picture you add." },
  ],
  howToSteps: ["Add your icon picture","Look at it at each size and in the tab on light and dark","Press Check favicon for the details"],
  related: ["image-format-detector","svg-to-png","image-transparency-checker"],
  privacy: "local",
  input: {"accept":".ico,.png,.svg,.gif,.jpg,.jpeg,.webp,image/x-icon,image/png,image/svg+xml,image/gif,image/jpeg,image/webp","multiple":false,"minFiles":1,"maxFiles":1,"maxSizeMb":10},
  output: {"mime":"text/csv;charset=utf-8","fileName":"favicon-check.csv"},
};

export default config;
