import { Sparkles } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";

const ImageNoise = () => (
  <ImageEditTool
    title="Image Noise Adder"
    description="Add film grain or noise effect to your images"
    icon={Sparkles}
    colorClass="bg-tool-image-filters"
    href="/image-noise"
    controls={[{ label: "Noise Amount", key: "amount", min: 0, max: 100, step: 2, defaultValue: 30 }]}
    processImage={(ctx, img, canvas, values) => {
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imageData.data;
      const a = values.amount;
      for (let i = 0; i < d.length; i += 4) {
        const noise = (Math.random() - 0.5) * a * 2.55;
        d[i] = Math.max(0, Math.min(255, d[i] + noise));
        d[i+1] = Math.max(0, Math.min(255, d[i+1] + noise));
        d[i+2] = Math.max(0, Math.min(255, d[i+2] + noise));
      }
      ctx.putImageData(imageData, 0, 0);
    }}
  />
);

export default ImageNoise;
