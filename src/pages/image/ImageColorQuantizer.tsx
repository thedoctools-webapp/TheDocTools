import { Grid3X3 } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const ImageColorQuantizer = () => (
  <ImageEditTool title="Color Quantizer" description="Reduce image to limited color palette" icon={Grid3X3} colorClass="bg-tool-image-pixelate" href="/image-color-quantizer"
    controls={[{ label: "Colors", key: "colors", min: 2, max: 32, step: 1, defaultValue: 8 }]}
    processImage={(ctx, img, canvas, values) => {
      canvas.width = img.width; canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imageData.data;
      const factor = 256 / values.colors;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.round(Math.floor(d[i] / factor) * factor);
        d[i+1] = Math.round(Math.floor(d[i+1] / factor) * factor);
        d[i+2] = Math.round(Math.floor(d[i+2] / factor) * factor);
      }
      ctx.putImageData(imageData, 0, 0);
    }} />
);
export default ImageColorQuantizer;
