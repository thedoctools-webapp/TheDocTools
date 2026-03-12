import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const HeicToJpg = () => <ImageConversionTool title="HEIC to JPG" description="Convert Apple HEIC photos to universally compatible JPG format." icon={Image} colorClass="bg-tool-heic-jpg" inputAccept="image/heic,image/heif,.heic,.heif" inputLabel="Drop your HEIC images here" outputMime="image/jpeg" outputExt="jpg" quality={0.92} href="/heic-to-jpg" />;
export default HeicToJpg;
