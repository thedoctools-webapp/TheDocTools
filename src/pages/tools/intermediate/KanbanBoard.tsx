import { useMemo } from "react";
import { Columns3, Plus, Trash2, GripVertical } from "lucide-react";
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";
import { useState } from "react";

interface Task {
  id: string;
  title: string;
  column: "todo" | "progress" | "done";
}

const columns = [
  { id: "todo" as const, title: "To Do", color: "border-t-blue-500" },
  { id: "progress" as const, title: "In Progress", color: "border-t-yellow-500" },
  { id: "done" as const, title: "Done", color: "border-t-green-500" },
];

function SortableTask({ task, onDelete }: { task: Task; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-2 rounded-lg border bg-card p-3 shadow-sm",
        isDragging && "opacity-50 shadow-lg"
      )}
    >
      <button {...attributes} {...listeners} className="cursor-grab touch-none text-muted-foreground hover:text-foreground">
        <GripVertical className="h-4 w-4" />
      </button>
      <span className="flex-1 text-sm">{task.title}</span>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onDelete}>
        <Trash2 className="h-3 w-3" />
      </Button>
    </div>
  );
}

const KanbanBoard = () => {
  const [tasks, setTasks] = useLocalStorage<Task[]>("kanban-tasks", [
    { id: "1", title: "Research project requirements", column: "todo" },
    { id: "2", title: "Create wireframes", column: "todo" },
    { id: "3", title: "Design database schema", column: "progress" },
    { id: "4", title: "Setup project structure", column: "done" },
  ]);
  const [newTask, setNewTask] = useState("");
  const [activeColumn, setActiveColumn] = useState<"todo" | "progress" | "done">("todo");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const addTask = () => {
    if (!newTask.trim()) return;
    setTasks((prev) => [...prev, { id: Date.now().toString(), title: newTask.trim(), column: activeColumn }]);
    setNewTask("");
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleDragEnd = (event: DragEndEvent, columnId: "todo" | "progress" | "done") => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const columnTasks = tasks.filter((t) => t.column === columnId);
    const ids = columnTasks.map((t) => t.id);
    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));

    if (oldIndex !== -1 && newIndex !== -1) {
      const reordered = arrayMove(columnTasks, oldIndex, newIndex);
      setTasks((prev) => [...prev.filter((t) => t.column !== columnId), ...reordered]);
    }
  };

  const moveTask = (taskId: string, newColumn: "todo" | "progress" | "done") => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, column: newColumn } : t)));
  };

  return (
    <UtilityToolLayout
      title="Kanban Board"
      description="Drag and drop task management board"
      icon={Columns3}
      colorClass="bg-indigo-500"
    >
      <div className="space-y-6">
        <div className="flex gap-2">
          <Input
            placeholder="Add a new task..."
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTask()}
          />
          <select
            value={activeColumn}
            onChange={(e) => setActiveColumn(e.target.value as "todo" | "progress" | "done")}
            className="rounded-md border bg-background px-3"
          >
            {columns.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
          <Button onClick={addTask}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {columns.map((column) => {
            const columnTasks = tasks.filter((t) => t.column === column.id);
            const ids = columnTasks.map((t) => t.id);

            return (
              <div key={column.id} className={cn("rounded-xl border-t-4 bg-muted/30 p-4", column.color)}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold">{column.title}</h3>
                  <span className="text-sm text-muted-foreground">{columnTasks.length}</span>
                </div>

                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={(e) => handleDragEnd(e, column.id)}
                >
                  <SortableContext items={ids} strategy={verticalListSortingStrategy}>
                    <div className="space-y-2 min-h-[200px]">
                      {columnTasks.length === 0 ? (
                        <p className="text-center py-8 text-sm text-muted-foreground">No tasks</p>
                      ) : (
                        columnTasks.map((task) => (
                          <div key={task.id}>
                            <SortableTask task={task} onDelete={() => deleteTask(task.id)} />
                            <div className="flex gap-1 mt-1">
                              {columns.filter((c) => c.id !== column.id).map((c) => (
                                <button
                                  key={c.id}
                                  onClick={() => moveTask(task.id, c.id)}
                                  className="text-xs text-muted-foreground hover:text-foreground"
                                >
                                  → {c.title}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </SortableContext>
                </DndContext>
              </div>
            );
          })}
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default KanbanBoard;
