import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const WebpToJpg = () => <ImageConversionTool title="WebP to JPG" description="Convert WebP images to widely compatible JPG format." icon={Image} colorClass="bg-tool-webp-jpg" inputAccept="image/webp" inputLabel="Drop your WebP images here" outputMime="image/jpeg" outputExt="jpg" quality={0.92} href="/webp-to-jpg" />;
export default WebpToJpg;
