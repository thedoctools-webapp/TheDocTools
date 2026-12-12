import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Font Pairing Visualizer",
  slug: "font-pairing-visualizer",
  category: "CSS Playground",
  description: "Try a heading font with a body font from 40 Google Fonts, set sizes and weights, and copy CSS that loads exactly the weights you chose",
  tier: "free",
  keywords: ["font","pairing","typography","google fonts","heading","css"],
  faq: [
    { q: "Does this tool contact other sites?", a: "Yes. The fonts you pick are loaded from Google Fonts so you can see them, which means your browser contacts Google while you use this tool and Google can see which fonts you look at, as on any site that uses Google Fonts. The tool has no text box, so nothing you write is sent." },
    { q: "Why can I not pick every weight for every font?", a: "Each font comes in its own set of weights. Bebas Neue, for example, exists only in weight 400. The weight lists show what each font really has, and the CSS asks only for those, so the font link works." },
    { q: "What does the CSS contain?", a: "An @import line for the two fonts in the chosen weights, two variables with a matching fallback family (serif, sans-serif, monospace or cursive), and rules for body text and headings with your sizes." },
    { q: "Can I use the fonts without Google's servers?", a: "Yes, by downloading the font files from Google Fonts and hosting them yourself. This tool writes the hosted @import version only." },
  ],
  howToSteps: ["Choose a heading font and a body font, or pick a suggested pair","Set the weights and sizes and look at the sample","Press Generate CSS and copy the code"],
  related: ["css-card-generator","css-unit-converter","color-palette-generator"],
  privacy: "hybrid",
  outside: "The fonts you pick are loaded from Google Fonts, so your browser contacts Google while you use this tool. The tool has no text box, so nothing you write is sent.",
  input: {"accept":"text/plain","multiple":false,"minFiles":1,"maxFiles":1,"maxSizeMb":1},
  output: {"mime":"text/css;charset=utf-8","fileName":"fonts.css"},
};

export default config;
