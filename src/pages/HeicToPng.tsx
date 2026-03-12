import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const HeicToPng = () => <ImageConversionTool title="HEIC to PNG" description="Convert Apple HEIC photos to lossless PNG format." icon={Image} colorClass="bg-tool-heic-png" inputAccept="image/heic,image/heif,.heic,.heif" inputLabel="Drop your HEIC images here" outputMime="image/png" outputExt="png" href="/heic-to-png" />;
export default HeicToPng;
