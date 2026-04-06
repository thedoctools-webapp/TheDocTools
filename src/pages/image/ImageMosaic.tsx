import { Grid3X3 } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";

const ImageMosaic = () => (
  <ImageEditTool
    title="Image Mosaic Generator"
    description="Create a mosaic effect by dividing the image into colored blocks"
    icon={Grid3X3}
    colorClass="bg-tool-image-pixelate"
    href="/image-mosaic"
    controls={[{ label: "Block Size", key: "block", min: 2, max: 50, step: 1, defaultValue: 10, unit: "px" }]}
    processImage={(ctx, img, canvas, values) => {
      ctx.drawImage(img, 0, 0);
      const bs = values.block;
      for (let y = 0; y < canvas.height; y += bs) {
        for (let x = 0; x < canvas.width; x += bs) {
          const data = ctx.getImageData(x, y, Math.min(bs, canvas.width - x), Math.min(bs, canvas.height - y)).data;
          let r = 0, g = 0, b = 0, count = 0;
          for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i+1]; b += data[i+2]; count++; }
          ctx.fillStyle = `rgb(${Math.round(r/count)},${Math.round(g/count)},${Math.round(b/count)})`;
          ctx.fillRect(x, y, bs, bs);
        }
      }
    }}
  />
);

export default ImageMosaic;
