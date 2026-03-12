import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const JpgToPng = () => <ImageConversionTool title="JPG to PNG" description="Convert JPG images to PNG format with transparency support." icon={Image} colorClass="bg-tool-jpg-png" inputAccept="image/jpeg" inputLabel="Drop your JPG images here" outputMime="image/png" outputExt="png" href="/jpg-to-png" />;
export default JpgToPng;
