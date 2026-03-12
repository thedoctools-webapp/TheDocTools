import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const SvgToPng = () => <ImageConversionTool title="SVG to PNG" description="Convert scalable SVG graphics to raster PNG images." icon={Image} colorClass="bg-tool-svg-png" inputAccept="image/svg+xml,.svg" inputLabel="Drop your SVG files here" outputMime="image/png" outputExt="png" href="/svg-to-png" />;
export default SvgToPng;
