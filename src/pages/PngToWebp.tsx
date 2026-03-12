import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const PngToWebp = () => <ImageConversionTool title="PNG to WebP" description="Convert PNG images to WebP for better compression and web performance." icon={Image} colorClass="bg-tool-png-webp" inputAccept="image/png" inputLabel="Drop your PNG images here" outputMime="image/webp" outputExt="webp" quality={0.9} href="/png-to-webp" />;
export default PngToWebp;
