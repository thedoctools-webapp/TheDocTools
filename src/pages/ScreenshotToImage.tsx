import ImageConversionTool from "@/components/ImageConversionTool";
import { Camera } from "lucide-react";

const ScreenshotToImage = () => (
  <ImageConversionTool
    title="Screenshot to Image"
    description="Convert screenshots to downloadable PNG or JPG images"
    icon={Camera}
    colorClass="bg-tool-screenshot"
    inputAccept="image/*"
    inputLabel="Drop your screenshot here"
    outputMime="image/png"
    outputExt="png"
    href="/screenshot-to-image"
  />
);

export default ScreenshotToImage;
