import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SVG Path Editor",
  slug: "svg-path-editor",
  category: "UI / Design Tools",
  description: "Type or paste SVG path data, set the line, fill and drawing size, see the shape, and copy or download a complete SVG file",
  tier: "free",
  keywords: ["svg","path","editor","preview","vector","d attribute"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "What is path data?", a: "The text inside the d attribute of an SVG path: commands such as M (move), L (line), C (curve), A (arc) and Z (close), each followed by numbers." },
    { q: "What is refused?", a: "Anything that is not a path command, number, space or comma, and path data that does not start with M. This keeps typed text from adding tags or attributes to the file." },
    { q: "Why is part of my shape cut off?", a: "The drawing shows the area from 0,0 to the width and height you set. Raise the drawing width and height until the whole path fits." },
    { q: "How can I write the colours?", a: "As hex, rgb(), hsl() or a CSS colour name. Anything else is refused with an explanation." },
  ],
  howToSteps: ["Paste the path data","Set the line colour and width, the fill and the drawing size","Press Generate SVG, then copy the code or download the file"],
  related: ["svg-polygon-generator","svg-blob-generator","svg-to-png"],
  privacy: "local",
  input: {"accept":"text/plain","multiple":false,"minFiles":1,"maxFiles":1,"maxSizeMb":1},
  output: {"mime":"image/svg+xml;charset=utf-8","fileName":"path.svg"},
};

export default config;
