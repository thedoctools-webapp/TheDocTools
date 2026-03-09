import { useState } from "react";
import { Layout, Plus, Trash2, GripVertical, Eye, Edit2 } from "lucide-react";
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";

interface Section {
  id: string;
  type: "hero" | "about" | "skills" | "projects" | "contact";
  title: string;
  content: string;
}

const sectionTypes = [
  { value: "hero", label: "Hero Section" },
  { value: "about", label: "About Me" },
  { value: "skills", label: "Skills" },
  { value: "projects", label: "Projects" },
  { value: "contact", label: "Contact" },
];

function SortableSection({ section, onEdit, onDelete }: { section: Section; onEdit: () => void; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: section.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className={cn("flex items-center gap-3 rounded-lg border bg-card p-4", isDragging && "opacity-50 shadow-lg")}>
      <button {...attributes} {...listeners} className="cursor-grab touch-none text-muted-foreground hover:text-foreground">
        <GripVertical className="h-5 w-5" />
      </button>
      <div className="flex-1">
        <p className="font-semibold">{section.title}</p>
        <p className="text-sm text-muted-foreground capitalize">{section.type}</p>
      </div>
      <Button variant="ghost" size="icon" onClick={onEdit}><Edit2 className="h-4 w-4" /></Button>
      <Button variant="ghost" size="icon" onClick={onDelete}><Trash2 className="h-4 w-4" /></Button>
    </div>
  );
}

const PortfolioBuilder = () => {
  const [sections, setSections] = useLocalStorage<Section[]>("portfolio-sections", [
    { id: "1", type: "hero", title: "Welcome to My Portfolio", content: "I'm a passionate developer creating amazing digital experiences." },
    { id: "2", type: "about", title: "About Me", content: "I have 5 years of experience in web development, specializing in React and TypeScript." },
    { id: "3", type: "skills", title: "My Skills", content: "React, TypeScript, Node.js, Python, SQL, AWS, Docker" },
  ]);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [preview, setPreview] = useState(false);

  const [type, setType] = useState<Section["type"]>("about");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const resetForm = () => { setTitle(""); setContent(""); setType("about"); setEditingSection(null); setIsAdding(false); };

  const startAdd = () => { resetForm(); setIsAdding(true); };
  const startEdit = (section: Section) => { setType(section.type); setTitle(section.title); setContent(section.content); setEditingSection(section); setIsAdding(false); };

  const saveSection = () => {
    if (!title.trim()) return;
    if (editingSection) {
      setSections((prev) => prev.map((s) => (s.id === editingSection.id ? { ...s, type, title, content } : s)));
    } else {
      setSections((prev) => [...prev, { id: Date.now().toString(), type, title, content }]);
    }
    resetForm();
  };

  const deleteSection = (id: string) => setSections((prev) => prev.filter((s) => s.id !== id));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const ids = sections.map((s) => s.id);
      const oldIndex = ids.indexOf(String(active.id));
      const newIndex = ids.indexOf(String(over.id));
      setSections(arrayMove(sections, oldIndex, newIndex));
    }
  };

  if (preview) {
    return (
      <UtilityToolLayout title="Portfolio Builder" description="Create customizable portfolio sections" icon={Layout} colorClass="bg-pink-500">
        <div className="space-y-6">
          <Button variant="outline" onClick={() => setPreview(false)}>← Back to Editor</Button>
          <div className="rounded-xl border bg-card overflow-hidden">
            {sections.map((section) => (
              <div key={section.id} className={cn("p-8 border-b last:border-b-0", section.type === "hero" && "bg-gradient-to-r from-primary/10 to-primary/5 text-center py-16")}>
                <h2 className={cn("font-bold mb-4", section.type === "hero" ? "text-4xl" : "text-2xl")}>{section.title}</h2>
                {section.type === "skills" ? (
                  <div className="flex flex-wrap gap-2">{section.content.split(",").map((skill, i) => <span key={i} className="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm">{skill.trim()}</span>)}</div>
                ) : (
                  <p className="text-muted-foreground whitespace-pre-wrap">{section.content}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </UtilityToolLayout>
    );
  }

  return (
    <UtilityToolLayout title="Portfolio Builder" description="Create customizable portfolio sections" icon={Layout} colorClass="bg-pink-500">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold">Sections</h2>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setPreview(true)}><Eye className="h-4 w-4" /> Preview</Button>
              <Button onClick={startAdd}><Plus className="h-4 w-4" /> Add</Button>
            </div>
          </div>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {sections.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">No sections yet</p>
                ) : (
                  sections.map((section) => (
                    <SortableSection key={section.id} section={section} onEdit={() => startEdit(section)} onDelete={() => deleteSection(section.id)} />
                  ))
                )}
              </div>
            </SortableContext>
          </DndContext>
        </div>

        <div className="rounded-xl border bg-card p-6">
          <h2 className="font-semibold mb-4">{editingSection ? "Edit Section" : isAdding ? "New Section" : "Select a section to edit"}</h2>
          {(isAdding || editingSection) && (
            <div className="space-y-4">
              <Select value={type} onValueChange={(v) => setType(v as Section["type"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{sectionTypes.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Section title" />
              <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Section content..." className="min-h-[150px]" />
              <div className="flex gap-2">
                <Button onClick={saveSection} className="flex-1">Save</Button>
                <Button variant="outline" onClick={resetForm}>Cancel</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default PortfolioBuilder;
