import { Grid3X3 } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const ImagePixelate = () => (
  <ImageEditTool title="Image Pixelate" description="Apply a pixelation effect to your images for privacy or artistic purposes." icon={Grid3X3} colorClass="bg-tool-image-pixelate" href="/image-pixelate"
    controls={[{ label: "Pixel Size", key: "size", min: 1, max: 50, step: 1, defaultValue: 10, unit: "px" }]}
    processImage={(ctx, img, canvas, values) => {
      const size = Math.max(1, values.size);
      // Draw small then scale up for pixelation
      const w = Math.ceil(canvas.width / size);
      const h = Math.ceil(canvas.height / size);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, w, h);
      ctx.drawImage(canvas, 0, 0, w, h, 0, 0, canvas.width, canvas.height);
    }}
  />
);
export default ImagePixelate;
