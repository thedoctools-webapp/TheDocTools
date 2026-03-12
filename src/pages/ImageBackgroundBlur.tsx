import { Focus } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const ImageBackgroundBlur = () => (
  <ImageEditTool title="Image Background Blur" description="Blur the background while keeping the center area sharp, creating a depth-of-field effect." icon={Focus} colorClass="bg-tool-image-bg-blur" href="/image-background-blur"
    controls={[
      { label: "Blur Strength", key: "blur", min: 0, max: 20, step: 0.5, defaultValue: 8, unit: "px" },
      { label: "Focus Area Size", key: "size", min: 10, max: 80, step: 5, defaultValue: 40, unit: "%" },
    ]}
    processImage={(ctx, img, canvas, values) => {
      // Draw blurred full image
      ctx.filter = `blur(${values.blur}px)`;
      ctx.drawImage(img, 0, 0);
      ctx.filter = "none";
      // Draw sharp center using clip
      const cx = canvas.width / 2, cy = canvas.height / 2;
      const rx = (canvas.width * values.size) / 200, ry = (canvas.height * values.size) / 200;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    }}
  />
);
export default ImageBackgroundBlur;
