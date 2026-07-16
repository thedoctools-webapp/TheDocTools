import { FileIcon, FileText, Film, Image as ImageIcon, Loader2 } from "lucide-react";
import { useFilePreview } from "@/hooks/useFilePreview";
import type { FileAsset } from "@/lib/files/types";
import { cn } from "@/lib/utils";

interface Props {
  asset: Pick<FileAsset, "id" | "mime_type" | "status" | "original_name" | "display_name">;
  size?: number;
  className?: string;
}

function FallbackIcon({ mime, className }: { mime: string; className?: string }) {
  if (mime.startsWith("image/")) return <ImageIcon className={className} />;
  if (mime.startsWith("video/")) return <Film className={className} />;
  if (mime === "application/pdf") return <FileText className={className} />;
  return <FileIcon className={className} />;
}

export function FilePreview({ asset, size = 80, className }: Props) {
  const { url, loading, kind } = useFilePreview(asset);
  const alt = asset.display_name || asset.original_name || "file preview";

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted",
        className,
      )}
      style={{ width: size, height: size }}
      aria-label={alt}
    >
      {url ? (
        <img src={url} alt={alt} className="h-full w-full object-cover" loading="lazy" />
      ) : loading && kind !== "none" && kind !== "video" ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      ) : (
        <FallbackIcon mime={asset.mime_type || ""} className="h-6 w-6 text-muted-foreground" />
      )}
    </div>
  );
}

export default FilePreview;
