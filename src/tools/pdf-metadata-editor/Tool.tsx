import { useEffect, useId, useRef, useState } from "react";
import { Info } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import config from "./tool.config";
import { EMPTY_META, type MetadataOptions, type PdfMeta } from "./engine";

const FIELDS: { key: keyof PdfMeta; label: string; hint?: string }[] = [
  { key: "title", label: "Title" },
  { key: "author", label: "Author" },
  { key: "subject", label: "Subject" },
  { key: "keywords", label: "Keywords", hint: "Separate with commas" },
  { key: "creator", label: "Made with (app name)" },
];

function Options({ o, set, file }: { o: MetadataOptions; set: (o: MetadataOptions) => void; file?: File }) {
  const base = useId();
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const loaded = useRef<File | null>(null);

  // Prefill the form with the file's current details, once per file.
  useEffect(() => {
    if (!file || loaded.current === file) return;
    loaded.current = file;
    let live = true;
    setStatus("loading");
    (async () => {
      try {
        const { readMeta } = await import("./engine");
        const meta = await readMeta(new Uint8Array(await file.arrayBuffer()));
        if (live) { set(meta); setStatus("ready"); }
      } catch {
        if (live) setStatus("failed");
      }
    })();
    return () => { live = false; };
  }, [file, set]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground" role="status">
        {status === "loading" ? "Reading the current details..." : status === "failed" ? "Couldn't read the current details. You can still type new ones." : "Empty fields are removed from the file."}
      </p>
      {FIELDS.map((f) => (
        <div key={f.key} className="space-y-1">
          <Label htmlFor={`${base}-${f.key}`}>{f.label}</Label>
          <Input id={`${base}-${f.key}`} className="min-h-11" maxLength={500} value={o[f.key]} disabled={status === "loading"}
            placeholder={f.hint} onChange={(e) => set({ ...o, [f.key]: e.target.value })} />
        </div>
      ))}
    </div>
  );
}

const PdfMetadataEditorTool = () => (
  <ToolShell<MetadataOptions>
    config={config}
    icon={Info}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={EMPTY_META}
    reorderable={false}
    actionLabel={() => "Save details"}
    renderOptions={(o, set, files) => <Options o={o} set={set} file={files[0]} />}
  />
);

export default PdfMetadataEditorTool;
