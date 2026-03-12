import { Contrast } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const AdjustContrast = () => (
  <ImageEditTool title="Adjust Contrast" description="Modify the contrast of your images to make details pop." icon={Contrast} colorClass="bg-tool-image-contrast" href="/adjust-contrast"
    controls={[{ label: "Contrast", key: "contrast", min: 0, max: 200, step: 5, defaultValue: 100, unit: "%" }]}
    processImage={(ctx, img, canvas, values) => {
      ctx.filter = `contrast(${values.contrast}%)`;
      ctx.drawImage(img, 0, 0);
      ctx.filter = "none";
    }}
  />
);
export default AdjustContrast;
