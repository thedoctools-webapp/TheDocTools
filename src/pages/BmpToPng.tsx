import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const BmpToPng = () => <ImageConversionTool title="BMP to PNG" description="Convert BMP bitmap images to compressed PNG format." icon={Image} colorClass="bg-tool-bmp-png" inputAccept="image/bmp,.bmp" inputLabel="Drop your BMP images here" outputMime="image/png" outputExt="png" href="/bmp-to-png" />;
export default BmpToPng;
