import { Image } from "lucide-react";
import ImageConversionTool from "@/components/ImageConversionTool";
const GifToJpg = () => <ImageConversionTool title="GIF to JPG" description="Convert GIF images to JPG format. Extracts the first frame." icon={Image} colorClass="bg-tool-gif-jpg" inputAccept="image/gif" inputLabel="Drop your GIF images here" outputMime="image/jpeg" outputExt="jpg" quality={0.92} href="/gif-to-jpg" />;
export default GifToJpg;
