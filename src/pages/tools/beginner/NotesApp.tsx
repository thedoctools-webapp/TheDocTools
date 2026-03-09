import { useState } from "react";
import { StickyNote, Plus, Trash2, Search } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";

interface Note {
  id: string;
  title: string;
  content: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

const colors = [
  "bg-yellow-100 dark:bg-yellow-900/30",
  "bg-pink-100 dark:bg-pink-900/30",
  "bg-blue-100 dark:bg-blue-900/30",
  "bg-green-100 dark:bg-green-900/30",
  "bg-purple-100 dark:bg-purple-900/30",
  "bg-orange-100 dark:bg-orange-900/30",
];

const NotesApp = () => {
  const [notes, setNotes] = useLocalStorage<Note[]>("notes-app", []);
  const [search, setSearch] = useState("");
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);

  const createNote = () => {
    const newNote: Note = {
      id: Date.now().toString(),
      title: "Untitled Note",
      content: "",
      color: colors[Math.floor(Math.random() * colors.length)],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => [newNote, ...prev]);
    setSelectedNote(newNote);
  };

  const updateNote = (id: string, updates: Partial<Note>) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n))
    );
    if (selectedNote?.id === id) {
      setSelectedNote((prev) => (prev ? { ...prev, ...updates } : null));
    }
  };

  const deleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (selectedNote?.id === id) setSelectedNote(null);
  };

  const filteredNotes = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <UtilityToolLayout
      title="Notes App"
      description="Create, edit, and organize your sticky notes"
      icon={StickyNote}
      colorClass="bg-yellow-500"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1 space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button onClick={createNote}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {filteredNotes.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">
                {search ? "No matching notes" : "No notes yet. Create one!"}
              </p>
            ) : (
              filteredNotes.map((note) => (
                <button
                  key={note.id}
                  onClick={() => setSelectedNote(note)}
                  className={cn(
                    "w-full text-left rounded-lg p-4 transition-all",
                    note.color,
                    selectedNote?.id === note.id && "ring-2 ring-primary"
                  )}
                >
                  <h3 className="font-semibold truncate text-foreground">{note.title}</h3>
                  <p className="text-sm text-muted-foreground truncate">{note.content || "Empty note"}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {new Date(note.updatedAt).toLocaleDateString()}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          {selectedNote ? (
            <div className={cn("rounded-xl p-6 h-full", selectedNote.color)}>
              <div className="flex justify-between items-start mb-4">
                <Input
                  value={selectedNote.title}
                  onChange={(e) => updateNote(selectedNote.id, { title: e.target.value })}
                  className="text-xl font-bold border-none bg-transparent p-0 h-auto focus-visible:ring-0"
                  placeholder="Note title"
                />
                <Button variant="ghost" size="icon" onClick={() => deleteNote(selectedNote.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <Textarea
                value={selectedNote.content}
                onChange={(e) => updateNote(selectedNote.id, { content: e.target.value })}
                className="min-h-[40vh] border-none bg-transparent resize-none focus-visible:ring-0"
                placeholder="Start typing..."
              />
              <div className="mt-4 flex gap-2">
                {colors.map((color) => (
                  <button
                    key={color}
                    onClick={() => updateNote(selectedNote.id, { color })}
                    className={cn(
                      "h-6 w-6 rounded-full border-2",
                      color,
                      selectedNote.color === color ? "border-primary" : "border-transparent"
                    )}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full rounded-xl border bg-card">
              <div className="text-center">
                <StickyNote className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">Select a note or create a new one</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default NotesApp;
