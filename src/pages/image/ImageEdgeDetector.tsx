import { ScanLine } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";

const ImageEdgeDetector = () => (
  <ImageEditTool
    title="Image Edge Detector"
    description="Detect edges in images using Sobel operator"
    icon={ScanLine}
    colorClass="bg-tool-image-filters"
    href="/image-edge-detector"
    controls={[{ label: "Threshold", key: "threshold", min: 0, max: 255, step: 5, defaultValue: 50 }]}
    processImage={(ctx, img, canvas, values) => {
      ctx.drawImage(img, 0, 0);
      const src = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const out = ctx.createImageData(canvas.width, canvas.height);
      const w = canvas.width, h = canvas.height, d = src.data, o = out.data;
      const gray = (i: number) => (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = (y * w + x) * 4;
          const gx = -gray(((y-1)*w+x-1)*4) + gray(((y-1)*w+x+1)*4) - 2*gray((y*w+x-1)*4) + 2*gray((y*w+x+1)*4) - gray(((y+1)*w+x-1)*4) + gray(((y+1)*w+x+1)*4);
          const gy = -gray(((y-1)*w+x-1)*4) - 2*gray(((y-1)*w+x)*4) - gray(((y-1)*w+x+1)*4) + gray(((y+1)*w+x-1)*4) + 2*gray(((y+1)*w+x)*4) + gray(((y+1)*w+x+1)*4);
          const mag = Math.sqrt(gx * gx + gy * gy);
          const v = mag > values.threshold ? 255 : 0;
          o[idx] = o[idx+1] = o[idx+2] = v;
          o[idx+3] = 255;
        }
      }
      ctx.putImageData(out, 0, 0);
    }}
  />
);

export default ImageEdgeDetector;
