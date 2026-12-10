import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const HeicToPng = () => <ImageConversionTool title="HEIC to PNG" description="Convert Apple HEIC photos in a browser that can open them, such as Safari. Chrome, Edge and Firefox cannot open HEIC pictures." icon={Image} colorClass="bg-role-image" inputAccept="image/heic,image/heif,.heic,.heif" inputLabel="Drop your HEIC images here" outputMime="image/png" outputExt="png" href="/heic-to-png" />;
export default HeicToPng;
