import { Palette } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const ImagePosterize = () => (
  <ImageEditTool title="Posterize Image" description="Reduce color levels for a poster effect" icon={Palette} colorClass="bg-tool-image-filters" href="/image-posterize"
    controls={[{ label: "Levels", key: "levels", min: 2, max: 16, step: 1, defaultValue: 4 }]}
    processImage={(ctx, img, canvas, values) => {
      canvas.width = img.width; canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imageData.data;
      const step = 255 / (values.levels - 1);
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.round(Math.round(d[i] / step) * step);
        d[i+1] = Math.round(Math.round(d[i+1] / step) * step);
        d[i+2] = Math.round(Math.round(d[i+2] / step) * step);
      }
      ctx.putImageData(imageData, 0, 0);
    }} />
);
export default ImagePosterize;
