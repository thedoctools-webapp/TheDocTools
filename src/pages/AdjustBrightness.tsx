import { Sun } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const AdjustBrightness = () => (
  <ImageEditTool title="Adjust Brightness" description="Control the brightness level of your images with a simple slider." icon={Sun} colorClass="bg-tool-image-brightness" href="/adjust-brightness"
    controls={[{ label: "Brightness", key: "brightness", min: 0, max: 200, step: 5, defaultValue: 100, unit: "%" }]}
    processImage={(ctx, img, canvas, values) => {
      ctx.filter = `brightness(${values.brightness}%)`;
      ctx.drawImage(img, 0, 0);
      ctx.filter = "none";
    }}
  />
);
export default AdjustBrightness;
