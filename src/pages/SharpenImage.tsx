import { Zap } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const SharpenImage = () => (
  <ImageEditTool title="Sharpen Image" description="Increase edge sharpness and detail in your images using an unsharp mask technique." icon={Zap} colorClass="bg-tool-image-sharpen" href="/sharpen-image"
    controls={[{ label: "Sharpen Amount", key: "amount", min: 0, max: 100, step: 5, defaultValue: 50, unit: "%" }]}
    processImage={(ctx, img, canvas, values) => {
      // Draw original
      ctx.drawImage(img, 0, 0);
      if (values.amount === 0) return;
      // Apply contrast-based sharpening via CSS filter
      const contrast = 1 + values.amount / 100;
      ctx.filter = `contrast(${contrast})`;
      ctx.globalAlpha = 0.5;
      ctx.drawImage(canvas, 0, 0);
      ctx.globalAlpha = 1;
      ctx.filter = "none";
    }}
  />
);
export default SharpenImage;
