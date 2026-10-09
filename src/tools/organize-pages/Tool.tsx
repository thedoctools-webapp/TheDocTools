import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, LayoutGrid, Trash2 } from "lucide-react";
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, rectSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import ToolShell from "../shell/ToolShell";
import { usePdfPageCount } from "../shared/PagePicker";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import config from "./tool.config";
import type { OrganizeOptions } from "./engine";

interface Item { index: number; deleted: boolean }

function SortablePage({ item, pos, last, onMove, onToggle }: {
  item: Item; pos: number; last: number; onMove: (d: -1 | 1) => void; onToggle: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.index });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex flex-col items-center gap-1 rounded-xl border border-border bg-muted p-2", isDragging && "z-10 shadow-lg", item.deleted && "opacity-50")}>
      <div {...attributes} {...listeners} aria-label={`Page ${item.index + 1}, position ${pos + 1}. Drag to move.`}
        className="flex h-16 w-12 cursor-grab touch-none items-center justify-center rounded border border-border bg-background text-sm font-bold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {item.index + 1}
      </div>
      <div className="flex">
        <Button type="button" variant="ghost" size="icon" className="h-11 w-9" disabled={pos === 0} aria-label={`Move page ${item.index + 1} earlier`} onClick={() => onMove(-1)}><ArrowLeft className="h-4 w-4" /></Button>
        <Button type="button" variant="ghost" size="icon" className="h-11 w-9" disabled={pos === last} aria-label={`Move page ${item.index + 1} later`} onClick={() => onMove(1)}><ArrowRight className="h-4 w-4" /></Button>
      </div>
      <Button type="button" variant="ghost" size="sm" className="min-h-11 text-xs" onClick={onToggle}
        aria-label={item.deleted ? `Restore page ${item.index + 1}` : `Remove page ${item.index + 1}`}>
        {item.deleted ? "Restore" : <Trash2 className="h-4 w-4" aria-hidden="true" />}
      </Button>
    </li>
  );
}

function Organizer({ file, set }: { file: File; set: (o: OrganizeOptions) => void }) {
  const count = usePdfPageCount(file);
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => { if (count) setItems(Array.from({ length: count }, (_, i) => ({ index: i, deleted: false }))); }, [count]);
  useEffect(() => { set({ order: items.filter((i) => !i.deleted).map((i) => i.index) }); }, [items]); // eslint-disable-line react-hooks/exhaustive-deps
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = useMemo(() => items.map((i) => i.index), [items]);

  if (count === null) return <p className="text-sm text-muted-foreground">Reading pages...</p>;
  if (count === 0) return <p className="text-sm text-muted-foreground">Pages could not be read. The file may be damaged or password protected.</p>;

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) setItems((p) => arrayMove(p, ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id))));
  };
  const kept = items.filter((i) => !i.deleted).length;
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground" aria-live="polite">Drag pages or use the arrows. {kept} of {count} pages kept.</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={rectSortingStrategy}>
          <ol className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6" aria-label="Pages in new order">
            {items.map((it, pos) => (
              <SortablePage key={it.index} item={it} pos={pos} last={items.length - 1}
                onMove={(d) => setItems((p) => arrayMove(p, pos, pos + d))}
                onToggle={() => setItems((p) => p.map((x) => (x.index === it.index ? { ...x, deleted: !x.deleted } : x)))} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}

const OrganizePagesTool = () => (
  <ToolShell<OrganizeOptions>
    config={config}
    icon={LayoutGrid}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ order: [] }}
    reorderable={false}
    actionLabel={() => "Save new order"}
    renderOptions={(_o, set, files) => (files[0] ? <Organizer key={`${files[0].name}-${files[0].size}`} file={files[0]} set={set} /> : null)}
  />
);

export default OrganizePagesTool;
