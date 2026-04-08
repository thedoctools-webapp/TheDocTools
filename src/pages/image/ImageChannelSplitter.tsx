import { Layers } from "lucide-react";
import ImageEditTool from "@/components/ImageEditTool";
const ImageChannelSplitter = () => (
  <ImageEditTool title="RGB Channel Splitter" description="View individual R, G, B channels" icon={Layers} colorClass="bg-tool-image-filters" href="/image-channel-splitter"
    controls={[{ label: "Channel (0=All, 1=R, 2=G, 3=B)", key: "channel", min: 0, max: 3, step: 1, defaultValue: 0 }]}
    processImage={(ctx, img, canvas, values) => {
      canvas.width = img.width; canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      if (values.channel === 0) return;
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imageData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (values.channel !== 1) d[i] = 0;
        if (values.channel !== 2) d[i + 1] = 0;
        if (values.channel !== 3) d[i + 2] = 0;
      }
      ctx.putImageData(imageData, 0, 0);
    }} />
);
export default ImageChannelSplitter;
