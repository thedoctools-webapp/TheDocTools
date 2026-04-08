import { BarChart3 } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const ImageHistogram = () => (
  <ImageEditTool title="Image Histogram Viewer" description="View RGB histogram of your image" icon={BarChart3} colorClass="bg-tool-image-filters" href="/image-histogram"
    controls={[{ label: "Channel", key: "channel", min: 0, max: 3, step: 1, defaultValue: 0, unit: "" }]}
    processImage={(ctx, img, canvas, values) => {
      canvas.width = img.width; canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const bins = { r: new Array(256).fill(0), g: new Array(256).fill(0), b: new Array(256).fill(0) };
      for (let i = 0; i < data.length; i += 4) { bins.r[data[i]]++; bins.g[data[i+1]]++; bins.b[data[i+2]]++; }
      ctx.fillStyle = "#000"; ctx.fillRect(0, canvas.height - 200, canvas.width, 200);
      const maxVal = Math.max(...bins.r, ...bins.g, ...bins.b);
      const w = canvas.width / 256;
      const drawChannel = (b: number[], color: string) => { ctx.fillStyle = color; ctx.globalAlpha = 0.6; b.forEach((v, x) => { const h = (v / maxVal) * 180; ctx.fillRect(x * w, canvas.height - h, w, h); }); ctx.globalAlpha = 1; };
      drawChannel(bins.r, "#ff4444"); drawChannel(bins.g, "#44ff44"); drawChannel(bins.b, "#4444ff");
    }} />
);
export default ImageHistogram;
