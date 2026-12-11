import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SVG Polygon Generator",
  slug: "svg-polygon-generator",
  category: "CSS Playground",
  description: "Draw a regular polygon or star with 3 to 20 sides or points and get it as an SVG file or as a CSS clip-path",
  tier: "free",
  keywords: ["svg","polygon","star","clip-path","shape","hexagon"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How large is the SVG?", a: "Exactly as large as the shape and its outline: twice the radius plus the outline width. The outline has rounded corners so sharp star points never poke outside the drawing." },
    { q: "What does Inner size do for a star?", a: "It sets how deep the notches between the points are, as a share of the radius. A small value gives thin spikes, a large one gives a nearly round shape." },
    { q: "What does Stretch to the box edges do?", a: "It applies to the CSS clip-path. Switched on, the shape touches all four edges of the element, so a triangle becomes the familiar 50% 0%, 100% 100%, 0% 100%. Switched off, the shape keeps its true proportions inside a circle." },
    { q: "Where does the first corner go?", a: "At the top, with the others following clockwise. Rotation turns the whole shape clockwise by the degrees you enter." },
  ],
  howToSteps: ["Choose polygon or star and the number of sides or points","Set the size, rotation and colours","Choose SVG or CSS clip-path, press Generate and copy the code"],
  related: ["css-clip-path-generator","svg-path-editor","svg-blob-generator"],
  privacy: "local",
  input: {"accept":"text/plain","multiple":false,"minFiles":1,"maxFiles":1,"maxSizeMb":1},
  output: {"mime":"text/plain;charset=utf-8","fileName":"polygon.svg"},
};

export default config;
