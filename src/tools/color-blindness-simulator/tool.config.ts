import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Color Blindness Simulator",
  slug: "color-blindness-simulator",
  category: "CSS Playground",
  description: "See a picture as seven kinds of colour vision deficiency are modelled to see it, and save the simulated copy",
  tier: "free",
  keywords: ["color blindness","colour blindness","simulate","accessibility","protanopia","deuteranopia"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "How is the simulation made?", a: "With the published model of Machado, Oliveira and Fernandes (2009): full strength for protanopia, deuteranopia and tritanopia, and 60% strength for the three weaker forms. Colours are mixed in linear light, the way light itself adds up. Achromatopsia keeps only brightness." },
    { q: "How accurate is it?", a: "It is an approximation. Colour vision differs from person to person and screens differ too, so use it to spot colour pairs that may be hard to tell apart, not as a medical test." },
    { q: "What happens to greys and see-through areas?", a: "They are left exactly as they are. Only colours shift." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated file is used. A screenshot of your design works well." },
  ],
  howToSteps: ["Add one or more pictures, such as a screenshot of your design","Choose a kind of colour vision and look at the preview","Press Simulate and download the result"],
  related: ["color-accessibility-checker","wcag-color-pair","image-filters"],
  privacy: "local",
  input: {"accept":".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp","multiple":true,"minFiles":1,"maxFiles":20,"maxSizeMb":50,"batch":true},
  output: {"mime":"image/png","fileName":"simulated.png","label":"JPG or PNG"},
};

export default config;
