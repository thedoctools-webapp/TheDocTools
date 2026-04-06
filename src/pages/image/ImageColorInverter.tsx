import { Contrast } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";

const ImageColorInverter = () => (
  <ImageEditTool
    title="Image Color Inverter"
    description="Invert all colors in your image for a negative effect"
    icon={Contrast}
    colorClass="bg-tool-image-filters"
    href="/image-color-inverter"
    controls={[{ label: "Intensity", key: "intensity", min: 0, max: 100, step: 1, defaultValue: 100, unit: "%" }]}
    processImage={(ctx, img, canvas, values) => {
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imageData.data;
      const t = values.intensity / 100;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.round(d[i] + (255 - 2 * d[i]) * t);
        d[i + 1] = Math.round(d[i + 1] + (255 - 2 * d[i + 1]) * t);
        d[i + 2] = Math.round(d[i + 2] + (255 - 2 * d[i + 2]) * t);
      }
      ctx.putImageData(imageData, 0, 0);
    }}
  />
);

export default ImageColorInverter;
