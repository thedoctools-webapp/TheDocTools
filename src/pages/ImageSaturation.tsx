import { Palette } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const ImageSaturation = () => (
  <ImageEditTool title="Image Saturation" description="Adjust color saturation from grayscale to vivid colors." icon={Palette} colorClass="bg-tool-image-saturation" href="/image-saturation"
    controls={[{ label: "Saturation", key: "saturation", min: 0, max: 300, step: 10, defaultValue: 100, unit: "%" }]}
    processImage={(ctx, img, canvas, values) => {
      ctx.filter = `saturate(${values.saturation}%)`;
      ctx.drawImage(img, 0, 0);
      ctx.filter = "none";
    }}
  />
);
export default ImageSaturation;
