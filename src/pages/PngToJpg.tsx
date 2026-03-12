import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const PngToJpg = () => <ImageConversionTool title="PNG to JPG" description="Convert PNG images to JPG format. Reduce file size while maintaining quality." icon={Image} colorClass="bg-tool-png-jpg" inputAccept="image/png" inputLabel="Drop your PNG images here" outputMime="image/jpeg" outputExt="jpg" quality={0.92} href="/png-to-jpg" />;
export default PngToJpg;
