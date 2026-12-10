import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const HeicToJpg = () => <ImageConversionTool title="HEIC to JPG" description="Convert Apple HEIC photos in a browser that can open them, such as Safari. Chrome, Edge and Firefox cannot open HEIC pictures." icon={Image} colorClass="bg-role-image" inputAccept="image/heic,image/heif,.heic,.heif" inputLabel="Drop your HEIC images here" outputMime="image/jpeg" outputExt="jpg" quality={0.92} href="/heic-to-jpg" />;
export default HeicToJpg;
