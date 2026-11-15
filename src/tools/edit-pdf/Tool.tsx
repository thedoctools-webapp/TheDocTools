import { useId } from "react";
import { Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { usePdfPageCount } from "../shared/PagePicker";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { EditPdfOptions, TextAnnotation } from "./engine";

function Options({ file, options, setOptions }: { file: File; options: EditPdfOptions; setOptions: (value: EditPdfOptions) => void }) {
  const pageCount = usePdfPageCount(file);
  const ids = useId();
  const current = { text: "", page: 1, x: 50, y: 50, fontSize: 12 };
  const update = (index: number, patch: Partial<TextAnnotation>) => setOptions({
    annotations: options.annotations.map((annotation, annotationIndex) => annotationIndex === index ? { ...annotation, ...patch } : annotation),
  });
  const add = () => setOptions({ annotations: [...options.annotations, { ...current }] });
  return (
    <div className="space-y-4">
      {pageCount === null && <p className="text-sm text-muted-foreground" role="status">Reading PDF pages...</p>}
      {pageCount === 0 && <p className="text-sm text-destructive" role="alert">The PDF pages could not be read. If the file is password-protected, unlock it first.</p>}
      <p className="text-sm text-muted-foreground">Add text to a page. Positions are measured in PDF points from the visible lower-left corner. Text is added over the page; original text is not replaced.</p>
      <ol className="space-y-4" aria-label="Text annotations">
        {options.annotations.map((annotation, index) => (
          <li key={`${ids}-${index}`} className="space-y-3 rounded-md border border-border p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Annotation {index + 1}</h3>
              <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => setOptions({ annotations: options.annotations.filter((_, i) => i !== index) })}>Remove</Button>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${ids}-${index}-text`}>Text to add</Label>
              <Textarea id={`${ids}-${index}-text`} rows={2} maxLength={2000} value={annotation.text} onChange={(event) => update(index, { text: event.target.value })} placeholder="Text to display on the page" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-2"><Label htmlFor={`${ids}-${index}-page`}>Page</Label><select id={`${ids}-${index}-page`} className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={annotation.page} onChange={(event) => update(index, { page: Number(event.target.value) })}>{Array.from({ length: Math.max(1, pageCount ?? 1) }, (_, page) => <option key={page} value={page + 1}>Page {page + 1}</option>)}</select></div>
              <div className="space-y-2"><Label htmlFor={`${ids}-${index}-x`}>X position</Label><Input id={`${ids}-${index}-x`} type="number" min={0} step={1} inputMode="numeric" value={annotation.x} onChange={(event) => update(index, { x: Number(event.target.value) })} className="min-h-11" /></div>
              <div className="space-y-2"><Label htmlFor={`${ids}-${index}-y`}>Y position</Label><Input id={`${ids}-${index}-y`} type="number" min={0} step={1} inputMode="numeric" value={annotation.y} onChange={(event) => update(index, { y: Number(event.target.value) })} className="min-h-11" /></div>
              <div className="space-y-2"><Label htmlFor={`${ids}-${index}-size`}>Font size</Label><Input id={`${ids}-${index}-size`} type="number" min={6} max={72} step={1} inputMode="numeric" value={annotation.fontSize} onChange={(event) => update(index, { fontSize: Number(event.target.value) })} className="min-h-11" /></div>
            </div>
          </li>
        ))}
      </ol>
      <Button type="button" variant="outline" className="min-h-11" disabled={options.annotations.length >= 100 || pageCount === 0} onClick={add}>Add text annotation</Button>
    </div>
  );
}

export default function EditPdfTool() {
  return (
    <ToolShell<EditPdfOptions>
      config={config}
      icon={Edit}
      colorClass="bg-role-document"
      loadEngine={() => import("./engine")}
      defaultOptions={{ annotations: [{ text: "", page: 1, x: 50, y: 50, fontSize: 12 }] }}
      reorderable={false}
      actionLabel={() => "Add text annotations"}
      renderOptions={(current, setOptions, files) => files[0] ? <Options file={files[0]} options={current} setOptions={setOptions} /> : null}
    />
  );
}