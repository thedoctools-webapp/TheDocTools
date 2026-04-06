import { FlipVertical } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";

const ImageReflection = () => (
  <ImageEditTool
    title="Image Reflection Generator"
    description="Add a mirror reflection effect below your image"
    icon={FlipVertical}
    colorClass="bg-tool-image-flip"
    href="/image-reflection"
    controls={[
      { label: "Reflection Height", key: "height", min: 10, max: 100, step: 5, defaultValue: 40, unit: "%" },
      { label: "Opacity", key: "opacity", min: 0, max: 100, step: 5, defaultValue: 50, unit: "%" },
    ]}
    processImage={(ctx, img, canvas, values) => {
      const reflH = Math.round(img.height * values.height / 100);
      canvas.width = img.width;
      canvas.height = img.height + reflH;
      ctx.drawImage(img, 0, 0);
      ctx.save();
      ctx.translate(0, canvas.height);
      ctx.scale(1, -1);
      ctx.globalAlpha = values.opacity / 100;
      ctx.drawImage(img, 0, 0, img.width, reflH, 0, 0, img.width, reflH);
      ctx.restore();
      const grad = ctx.createLinearGradient(0, img.height, 0, canvas.height);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(0,0,0,1)");
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = grad;
      ctx.fillRect(0, img.height, img.width, reflH);
      ctx.globalCompositeOperation = "source-over";
    }}
  />
);

export default ImageReflection;
