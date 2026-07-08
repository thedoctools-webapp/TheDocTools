// Renders a preview of the active document from its IndexedDB blob.
// Uses object URLs for PDF and image; text is decoded inline. No network.
import { useEffect, useState } from "react";
import type { CanvasDoc } from "./canvasStore";
import { getBlob } from "./canvasStore";

export default function DocPreview({ doc }: { doc: CanvasDoc }) {
  const [url, setUrl] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    setUrl(null);
    setText(null);
    getBlob(doc.id).then((buf) => {
      if (cancelled || !buf) return;
      if (doc.kind === "text") {
        setText(new TextDecoder().decode(buf).slice(0, 20_000));
        return;
      }
      const blob = new Blob([buf], { type: doc.mime });
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc.id, doc.kind, doc.mime]);

  if (doc.kind === "pdf") {
    return url ? (
      <iframe title={doc.name} src={url} className="h-full w-full rounded-md border bg-background" />
    ) : <Skeleton />;
  }
  if (doc.kind === "image") {
    return url ? (
      <div className="h-full w-full flex items-center justify-center bg-muted/30 rounded-md border overflow-auto">
        <img src={url} alt={doc.name} className="max-h-full max-w-full object-contain" />
      </div>
    ) : <Skeleton />;
  }
  if (doc.kind === "text") {
    return text !== null ? (
      <pre className="h-full w-full overflow-auto rounded-md border bg-background p-4 text-sm font-mono whitespace-pre-wrap">
        {text}
      </pre>
    ) : <Skeleton />;
  }
  return (
    <div className="h-full w-full rounded-md border bg-muted/20 flex items-center justify-center text-sm text-muted-foreground">
      No inline preview for this file type. Use the tool rail on the right.
    </div>
  );
}

function Skeleton() {
  return <div className="h-full w-full rounded-md border bg-muted/20 animate-pulse" />;
}
