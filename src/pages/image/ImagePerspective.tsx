import { Box } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";

const ImagePerspective = () => (
  <ImageEditTool
    title="Image Perspective Transformer"
    description="Apply perspective skew transformations to your images"
    icon={Box}
    colorClass="bg-tool-image-filters"
    href="/image-perspective"
    controls={[
      { label: "Skew X", key: "skewX", min: -45, max: 45, step: 1, defaultValue: 0, unit: "°" },
      { label: "Skew Y", key: "skewY", min: -45, max: 45, step: 1, defaultValue: 0, unit: "°" },
      { label: "Scale", key: "scale", min: 50, max: 150, step: 5, defaultValue: 100, unit: "%" },
    ]}
    processImage={(ctx, img, canvas, values) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      const s = values.scale / 100;
      ctx.transform(s, Math.tan(values.skewY * Math.PI / 180), Math.tan(values.skewX * Math.PI / 180), s, 0, 0);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    }}
  />
);

export default ImagePerspective;
