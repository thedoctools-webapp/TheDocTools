import { LayoutGrid } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";

const ImageTiler = () => (
  <ImageEditTool
    title="Image Tiler"
    description="Repeat your image as a seamless tile pattern"
    icon={LayoutGrid}
    colorClass="bg-tool-image-filters"
    href="/image-tiler"
    controls={[
      { label: "Horizontal Tiles", key: "cols", min: 1, max: 10, step: 1, defaultValue: 3 },
      { label: "Vertical Tiles", key: "rows", min: 1, max: 10, step: 1, defaultValue: 3 },
    ]}
    processImage={(ctx, img, canvas, values) => {
      const tw = Math.round(img.width / values.cols);
      const th = Math.round(img.height / values.rows);
      canvas.width = img.width;
      canvas.height = img.height;
      for (let y = 0; y < values.rows; y++) {
        for (let x = 0; x < values.cols; x++) {
          ctx.drawImage(img, 0, 0, img.width, img.height, x * tw, y * th, tw, th);
        }
      }
    }}
  />
);

export default ImageTiler;
