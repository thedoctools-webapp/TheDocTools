import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const SvgToJpg = () => <ImageConversionTool title="SVG to JPG" description="Convert scalable SVG graphics to JPG images." icon={Image} colorClass="bg-role-image" inputAccept="image/svg+xml,.svg" inputLabel="Drop your SVG files here" outputMime="image/jpeg" outputExt="jpg" quality={0.92} href="/svg-to-jpg" />;
export default SvgToJpg;
