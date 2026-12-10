import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image DPI Checker",
  slug: "image-dpi-checker",
  category: "Image Utilities",
  description: "Read the DPI stored in a JPG or PNG and work out its print size at any DPI you type",
  tier: "free",
  keywords: ["dpi","ppi","resolution","print size","image","photo"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The file is read in your browser and never leaves your device." },
    { q: "Where does the DPI come from?", a: "From the file itself: the JFIF or EXIF block of a JPG, or the pHYs block of a PNG. The report says which one was used. When a JPG has both, EXIF is used." },
    { q: "What if no DPI is stored?", a: "The report says so. No value such as 72 is assumed, and no print size at the stored DPI is shown." },
    { q: "Does DPI change the quality of the picture?", a: "No. DPI is only a note that tells a printer how large to print. The number of pixels decides how much detail there is. The same picture printed at a higher DPI comes out smaller and sharper." },
    { q: "What is the print size at the DPI I type?", a: "The pixel size divided by that DPI, in inches and centimetres. 300 is a common choice for photos viewed up close; you can type any value from 1 to 4800." },
    { q: "Why only JPG and PNG?", a: "These are the two types this tool reads a DPI from. Other types are refused with a message rather than reported as having no DPI." },
  ],
  howToSteps: ["Add one JPG or PNG","Type the DPI you plan to print at","Press Check DPI and read the report"],
  related: ["image-resizer","image-metadata-viewer","image-format-detector"],
  privacy: "local",
  input: { accept: ".jpg,.jpeg,.png,image/jpeg,image/png", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "text/csv", fileName: "dpi.csv" },
};

export default config;
