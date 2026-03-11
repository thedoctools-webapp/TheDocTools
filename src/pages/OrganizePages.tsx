import { useState, useMemo } from "react";
import { LayoutGrid, Trash2 } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import {
  DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, rectSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Stage = "upload" | "organize" | "processing" | "done";
interface PageItem { index: number; id: string; deleted: boolean }

function SortablePage({ item, onToggleDelete }: { item: PageItem; onToggleDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className={cn("relative flex flex-col items-center gap-1 rounded-lg border p-2 transition-all", isDragging && "shadow-lg z-10", item.deleted && "opacity-40")}>
      <div {...attributes} {...listeners} className="flex h-20 w-16 cursor-grab items-center justify-center rounded border bg-muted text-sm font-bold text-muted-foreground">
        {item.index + 1}
      </div>
      <button onClick={onToggleDelete} className={cn("text-xs transition-colors", item.deleted ? "text-primary hover:text-primary" : "text-muted-foreground hover:text-destructive")}>
        {item.deleted ? "Restore" : <Trash2 className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

const OrganizePages = () => {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const ids = useMemo(() => pages.map((p) => p.id), [pages]);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const bytes = new Uint8Array(await f.arrayBuffer());
    const doc = await PDFDocument.load(bytes);
    setPages(Array.from({ length: doc.getPageCount() }, (_, i) => ({ index: i, id: `page-${i}`, deleted: false })));
    setStage("organize");
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIdx = ids.indexOf(String(active.id));
      const newIdx = ids.indexOf(String(over.id));
      setPages(arrayMove(pages, oldIdx, newIdx));
    }
  };

  const toggleDelete = (id: string) => {
    setPages((prev) => prev.map((p) => p.id === id ? { ...p, deleted: !p.deleted } : p));
  };

  const handleApply = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(10);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes);
      const newDoc = await PDFDocument.create();
      const kept = pages.filter((p) => !p.deleted);
      const copiedPages = await newDoc.copyPages(srcDoc, kept.map((p) => p.index));
      copiedPages.forEach((p) => newDoc.addPage(p));
      setProgress(80);
      const pdfBytes = await newDoc.save();
      setResult(pdfBytes);
      setStage("done");
    } catch (err) {
      console.error("Organize failed:", err);
      setStage("organize");
    }
  };

  const handleReset = () => { setFile(null); setPages([]); setResult(null); setStage("upload"); };

  const keptCount = pages.filter((p) => !p.deleted).length;

  return (
    <ToolPageLayout title="Organize Pages" description="Reorder, delete or insert PDF pages" icon={LayoutGrid} colorClass="bg-tool-organize">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "organize" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <p className="text-sm text-muted-foreground mb-4"><strong className="text-foreground">{file?.name}</strong> | Drag to reorder, click trash to remove</p>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={ids} strategy={rectSortingStrategy}>
                <div className="grid grid-cols-4 gap-3 sm:grid-cols-5 md:grid-cols-6">
                  {pages.map((item) => (
                    <SortablePage key={item.id} item={item} onToggleDelete={() => toggleDelete(item.id)} />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleApply} size="lg" disabled={keptCount === 0}>Save {keptCount} pages</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Reorganizing pages..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`organized_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default OrganizePages;
