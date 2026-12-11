import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SVG to JPG",
  slug: "svg-to-jpg",
  category: "Image Conversion",
  description: "Draw SVG graphics as JPG pictures at their own size or any width you choose, over a background colour you pick",
  tier: "free",
  keywords: ["svg","jpg","convert","vector","image","svg to jpg"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and changed in your browser and never leaves your device." },
    { q: "How large is the result?", a: "Leave Width at 0 to use the size the SVG states for itself. Enter a width in pixels to draw it larger or smaller; the height follows so the shape is kept, and the drawing stays sharp at any size." },
    { q: "What if the SVG states no size?", a: "The size is taken from its viewBox. With neither, browsers use 300 x 150, and so does this tool. The result line says which was used." },
    { q: "What happens to see-through areas?", a: "JPG cannot hold them, so areas the SVG leaves empty are filled with the background colour you choose, white unless you change it." },
    { q: "Are linked pictures and fonts loaded?", a: "No. Pictures or fonts that the SVG links from other sites are not loaded, and scripts in it never run. Text may be drawn in a font from your device instead." },
    { q: "What if my file is not really an SVG?", a: "The tool reads the content of each file, not its name. A file of another type is refused with a message that says what it really is." },
  ],
  howToSteps: ["Add one or more SVG files","Enter a width, or leave 0 for the SVG's own size, and set quality and background","Press Convert and download the result, or a ZIP when you added several"],
  related: ["svg-to-png","image-converter","png-to-jpg"],
  privacy: "local",
  input: {"accept":".svg,image/svg+xml","multiple":true,"minFiles":1,"maxFiles":20,"maxSizeMb":20,"batch":true},
  output: {"mime":"image/jpeg","fileName":"converted.jpg"},
};

export default config;
