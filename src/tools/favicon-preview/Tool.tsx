import { useEffect, useState } from "react";
import { AppWindow, X } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import { PREVIEW_SIZES } from "./engine";

/** The user's own file shown through an <img> (which never runs scripts in an SVG) at each icon size. */
function IconPreview({ file }: { file: File | undefined }) {
  const [url, setUrl] = useState("");
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
    if (!file) { setUrl(""); return; }
    // The type is set for SVG so the browser draws it; other types are recognised from their content.
    const next = URL.createObjectURL(/\.svg$/i.test(file.name) ? new Blob([file], { type: "image/svg+xml" }) : file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  if (!file || !url) return null;
  if (broken) return <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">This browser cannot show {file.name} as a picture. Press Check favicon to see what kind of file it is.</p>;
  const tab = (dark: boolean) => (
    <div className={`flex min-w-0 flex-1 items-center gap-2 rounded-t-lg border border-b-0 px-3 py-2 ${dark ? "border-zinc-700 bg-zinc-800 text-zinc-100" : "border-zinc-300 bg-white text-zinc-900"}`} role="img" aria-label={`Browser tab on a ${dark ? "dark" : "light"} background`}>
      <img src={url} alt="" width={16} height={16} className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-xs">Your page title</span>
      <X className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
    </div>
  );
  return (
    <div className="space-y-4" data-testid="favicon-previews">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {PREVIEW_SIZES.map((size) => (
          <figure key={size} className="flex flex-col items-center justify-end gap-2 rounded-md border border-border bg-card p-3">
            <img src={url} alt={`Icon at ${size} by ${size} pixels`} width={size} height={size} style={{ width: size, height: size }} className="max-w-full object-contain" onError={() => setBroken(true)} />
            <figcaption className="text-xs text-muted-foreground">{size} x {size}</figcaption>
          </figure>
        ))}
      </div>
      <div className="flex gap-3 rounded-md border border-border bg-muted p-3 pb-0">{tab(false)}{tab(true)}</div>
      <p className="text-xs text-muted-foreground">Sizes are in screen points; a non-square picture is fitted inside the square here, while browsers may squeeze it.</p>
    </div>
  );
}

const FaviconPreviewTool = () => (
  <ToolShell<Record<string, never>>
    config={config}
    icon={AppWindow}
    colorClass="bg-role-dev"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "Check favicon"}
    renderOptions={(_o, _set, files) => <IconPreview file={files[0]} />}
  />
);

export default FaviconPreviewTool;
