import { Sun } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const ImageGamma = () => (
  <ImageEditTool title="Gamma Adjuster" description="Adjust image gamma correction" icon={Sun} colorClass="bg-tool-image-brightness" href="/image-gamma"
    controls={[{ label: "Gamma", key: "gamma", min: 0.1, max: 5, step: 0.1, defaultValue: 1 }]}
    processImage={(ctx, img, canvas, values) => {
      canvas.width = img.width; canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imageData.data;
      const g = 1 / values.gamma;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.pow(d[i] / 255, g) * 255;
        d[i+1] = Math.pow(d[i+1] / 255, g) * 255;
        d[i+2] = Math.pow(d[i+2] / 255, g) * 255;
      }
      ctx.putImageData(imageData, 0, 0);
    }} />
);
export default ImageGamma;
