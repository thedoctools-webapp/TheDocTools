import { FileType } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const MIME_MAP: Record<string, string> = {
  html:"text/html",css:"text/css",js:"application/javascript",json:"application/json",
  xml:"application/xml",pdf:"application/pdf",zip:"application/zip",
  jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",gif:"image/gif",svg:"image/svg+xml",
  webp:"image/webp",ico:"image/x-icon",mp3:"audio/mpeg",mp4:"video/mp4",
  webm:"video/webm",ogg:"audio/ogg",wav:"audio/wav",woff:"font/woff",woff2:"font/woff2",
  ttf:"font/ttf",otf:"font/otf",csv:"text/csv",txt:"text/plain",md:"text/markdown",
  doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",
  tar:"application/x-tar",gz:"application/gzip","7z":"application/x-7z-compressed",rar:"application/x-rar-compressed",
  yaml:"text/yaml",yml:"text/yaml",ts:"text/typescript",tsx:"text/tsx",jsx:"text/jsx",
};

const MimeTypeFinder = () => (
  <DevToolLayout
    title="MIME Type Finder"
    description="Find the MIME type for any file extension"
    icon={FileType}
    colorClass="bg-tool-dev-web"
    href="/mime-type-finder"
    inputLabel="File Extension"
    outputLabel="MIME Type"
    inputPlaceholder="Enter file extension (e.g. png, pdf, json)..."
    actionLabel="Find MIME Type"
    process={(input) => {
      const ext = input.trim().replace(/^\./, "").toLowerCase();
      if (!ext) return Object.entries(MIME_MAP).map(([e, m]) => `.${e} → ${m}`).join("\n");
      const mime = MIME_MAP[ext];
      if (mime) return `.${ext} → ${mime}`;
      return `Unknown extension: .${ext}\n\nAll known types:\n` + Object.entries(MIME_MAP).map(([e, m]) => `.${e} → ${m}`).join("\n");
    }}
    liveProcess
  />
);

export default MimeTypeFinder;
