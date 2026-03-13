import ImageEditTool from "@/components/ImageEditTool";
import { Minimize2 } from "lucide-react";

const ImageCompressor = () => (
  <ImageEditTool
    title="Image Compressor"
    description="Compress images to reduce file size while maintaining quality"
    icon={Minimize2}
    colorClass="bg-tool-image-compress"
    href="/image-compressor"
    controls={[
      { label: "Quality", key: "quality", min: 10, max: 100, step: 1, defaultValue: 80, unit: "%" },
    ]}
    processImage={(ctx, img, canvas, values) => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
    }}
    customDownload={(canvasRef, file, values) => {
      if (!canvasRef.current || !file) return;
      const quality = (values.quality || 80) / 100;
      canvasRef.current.toBlob(
        (blob) => {
          if (blob) {
            const { saveAs } = require("file-saver");
            saveAs(blob, file.name.replace(/\.[^.]+$/, "-compressed.jpg"));
          }
        },
        "image/jpeg",
        quality
      );
    }}
  />
);

export default ImageCompressor;
