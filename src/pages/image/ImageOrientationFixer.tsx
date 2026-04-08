import { RotateCw } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const ImageOrientationFixer = () => (
  <ImageEditTool title="Image Orientation Fixer" description="Fix rotated photos by resetting EXIF orientation" icon={RotateCw} colorClass="bg-tool-image-rotate" href="/image-orientation-fixer"
    controls={[{ label: "Rotate (degrees)", key: "rotate", min: 0, max: 270, step: 90, defaultValue: 0 }]}
    processImage={(ctx, img, canvas, values) => {
      const rot = values.rotate;
      if (rot === 90 || rot === 270) { canvas.width = img.height; canvas.height = img.width; } else { canvas.width = img.width; canvas.height = img.height; }
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    }} />
);
export default ImageOrientationFixer;
