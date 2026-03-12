import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const WebpToPng = () => <ImageConversionTool title="WebP to PNG" description="Convert WebP images to lossless PNG format." icon={Image} colorClass="bg-tool-webp-png" inputAccept="image/webp" inputLabel="Drop your WebP images here" outputMime="image/png" outputExt="png" href="/webp-to-png" />;
export default WebpToPng;
