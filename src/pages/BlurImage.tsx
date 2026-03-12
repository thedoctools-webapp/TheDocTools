import { Droplets } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const BlurImage = () => (
  <ImageEditTool title="Blur Image" description="Apply an adjustable Gaussian blur effect to your images." icon={Droplets} colorClass="bg-tool-image-blur" href="/blur-image"
    controls={[{ label: "Blur Strength", key: "blur", min: 0, max: 20, step: 0.5, defaultValue: 3, unit: "px" }]}
    processImage={(ctx, img, canvas, values) => {
      ctx.filter = `blur(${values.blur}px)`;
      ctx.drawImage(img, 0, 0);
      ctx.filter = "none";
    }}
  />
);
export default BlurImage;
