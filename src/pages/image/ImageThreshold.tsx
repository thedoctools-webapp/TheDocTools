import { Contrast } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const ImageThreshold = () => (
  <ImageEditTool title="Image Threshold" description="Convert to black and white using threshold" icon={Contrast} colorClass="bg-tool-image-contrast" href="/image-threshold"
    controls={[{ label: "Threshold", key: "threshold", min: 0, max: 255, step: 1, defaultValue: 128 }]}
    processImage={(ctx, img, canvas, values) => {
      canvas.width = img.width; canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imageData.data;
      for (let i = 0; i < d.length; i += 4) {
        const avg = (d[i] + d[i+1] + d[i+2]) / 3;
        const v = avg >= values.threshold ? 255 : 0;
        d[i] = d[i+1] = d[i+2] = v;
      }
      ctx.putImageData(imageData, 0, 0);
    }} />
);
export default ImageThreshold;
