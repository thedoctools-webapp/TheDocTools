import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PPT to Images",
  slug: "ppt-to-images",
  category: "PowerPoint Tools",
  description: "Save the pictures stored inside a PowerPoint presentation, named by the slide that shows them",
  tier: "free",
  keywords: ["powerpoint", "ppt", "pptx", "images", "pictures", "extract", "photos"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "Does this turn each slide into a picture?", a: "No. It saves the picture files that are stored inside the presentation, such as photos and logos placed on slides. Slide text, shapes and charts are not pictures. To get whole slides as pictures, save the presentation as PDF in PowerPoint and use PDF to JPG." },
    { q: "What quality do I get?", a: "With the setting As stored, every picture is the exact file that is inside the presentation, byte for byte, often larger than it appears on the slide. Converting to PNG keeps every pixel; converting to JPG fills see-through areas with white and compresses." },
    { q: "How are the files named?", a: "By the first slide that shows the picture, in the order slides are shown: slide-03-picture-1 and so on. A picture used on several slides is saved once. The file ending follows what the picture really is. Hidden slides count too, and the result line names them when they hold pictures." },
    { q: "What does Every picture in the file add?", a: "Pictures that are not placed on a slide itself: those in the slide design (masters and layouts) and in notes. They are named other-picture-1 and so on." },
    { q: "Which pictures cannot be converted?", a: "EMF, WMF, TIFF and SVG pictures are saved as stored even when PNG or JPG is chosen, because browsers cannot read them all. The result line says how many were converted. Videos and sounds are not saved." },
    { q: "Which files can I add?", a: "One .pptx file up to 100 MB, judged by its content, not its name. The old .ppt format and files protected with a password are refused; save them as .pptx without a password first." },
  ],
  howToSteps: ["Add one .pptx file", "Choose which pictures to save and whether to keep them as stored or convert them", "Press Save pictures and download the picture or the ZIP"],
  related: ["ppt-splitter", "ppt-compressor", "image-converter"],
  privacy: "local",
  input: { accept: ".pptx", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/zip", fileName: "pictures.zip" },
};

export default config;
