import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const JpgToWebp = () => <ImageConversionTool title="JPG to WebP" description="Convert JPG images to modern WebP format for smaller file sizes." icon={Image} colorClass="bg-tool-jpg-webp" inputAccept="image/jpeg" inputLabel="Drop your JPG images here" outputMime="image/webp" outputExt="webp" quality={0.9} href="/jpg-to-webp" />;
export default JpgToWebp;
