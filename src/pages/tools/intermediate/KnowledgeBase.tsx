import { useState } from "react";
import { BookMarked, Plus, Trash2, Search, ChevronRight, FileText, Folder } from "lucide-react";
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
  parentId: string | null;
  isFolder: boolean;
  createdAt: string;
  updatedAt: string;
}

const KnowledgeBase = () => {
  const [notes, setNotes] = useLocalStorage<Note[]>("knowledge-base", [
    { id: "1", title: "Getting Started", content: "# Welcome\n\nThis is your personal knowledge base. Create notes and organize them in folders.", parentId: null, isFolder: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    { id: "2", title: "Projects", content: "", parentId: null, isFolder: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  ]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  const toggleFolder = (id: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addNote = (parentId: string | null, isFolder: boolean) => {
    const newNote: Note = {
      id: Date.now().toString(),
      title: isFolder ? "New Folder" : "New Note",
      content: "",
      parentId,
      isFolder,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => [...prev, newNote]);
    if (!isFolder) {
      setSelectedNote(newNote);
      setEditMode(true);
      setEditTitle(newNote.title);
      setEditContent(newNote.content);
    }
    if (parentId) setExpandedFolders((prev) => new Set(prev).add(parentId));
  };

  const deleteNote = (id: string) => {
    const deleteRecursive = (noteId: string) => {
      const children = notes.filter((n) => n.parentId === noteId);
      children.forEach((c) => deleteRecursive(c.id));
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    };
    deleteRecursive(id);
    if (selectedNote?.id === id) setSelectedNote(null);
  };

  const saveNote = () => {
    if (!selectedNote) return;
    setNotes((prev) => prev.map((n) => 
      n.id === selectedNote.id 
        ? { ...n, title: editTitle, content: editContent, updatedAt: new Date().toISOString() }
        : n
    ));
    setSelectedNote({ ...selectedNote, title: editTitle, content: editContent });
    setEditMode(false);
  };

  const selectNote = (note: Note) => {
    if (note.isFolder) {
      toggleFolder(note.id);
    } else {
      setSelectedNote(note);
      setEditMode(false);
    }
  };

  const filteredNotes = search
    ? notes.filter((n) => 
        n.title.toLowerCase().includes(search.toLowerCase()) ||
        n.content.toLowerCase().includes(search.toLowerCase())
      )
    : null;

  const renderTree = (parentId: string | null, level: number = 0): JSX.Element[] => {
    return notes
      .filter((n) => n.parentId === parentId)
      .sort((a, b) => (a.isFolder === b.isFolder ? 0 : a.isFolder ? -1 : 1))
      .map((note) => (
        <div key={note.id}>
          <button
            onClick={() => selectNote(note)}
            className={cn(
              "w-full flex items-center gap-2 px-3 py-2 text-left text-sm rounded-lg hover:bg-muted transition-colors",
              selectedNote?.id === note.id && "bg-primary/10 text-primary"
            )}
            style={{ paddingLeft: `${12 + level * 16}px` }}
          >
            {note.isFolder ? (
              <ChevronRight className={cn("h-4 w-4 transition-transform", expandedFolders.has(note.id) && "rotate-90")} />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            <span className="flex-1 truncate">{note.title}</span>
          </button>
          {note.isFolder && expandedFolders.has(note.id) && renderTree(note.id, level + 1)}
        </div>
      ));
  };

  return (
    <UtilityToolLayout
      title="Knowledge Base"
      description="Nested notes with search and markdown"
      icon={BookMarked}
      colorClass="bg-indigo-500"
    >
      <div className="grid gap-6 lg:grid-cols-3 h-[70vh]">
        <div className="lg:col-span-1 rounded-xl border bg-card flex flex-col">
          <div className="p-4 border-b space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={() => addNote(null, true)}>
                <Folder className="h-4 w-4" /> Folder
              </Button>
              <Button size="sm" className="flex-1" onClick={() => addNote(null, false)}>
                <Plus className="h-4 w-4" /> Note
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {filteredNotes ? (
              filteredNotes.length === 0 ? (
                <p className="text-center py-4 text-muted-foreground">No results</p>
              ) : (
                filteredNotes.map((note) => (
                  <button
                    key={note.id}
                    onClick={() => { if (!note.isFolder) { setSelectedNote(note); setSearch(""); } }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-muted text-sm"
                  >
                    <p className="font-medium">{note.title}</p>
                    <p className="text-muted-foreground truncate">{note.content.slice(0, 50)}</p>
                  </button>
                ))
              )
            ) : (
              renderTree(null)
            )}
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl border bg-card flex flex-col">
          {selectedNote ? (
            <>
              <div className="flex items-center justify-between p-4 border-b">
                {editMode ? (
                  <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="text-lg font-semibold" />
                ) : (
                  <h2 className="text-lg font-semibold">{selectedNote.title}</h2>
                )}
                <div className="flex gap-2">
                  {editMode ? (
                    <>
                      <Button size="sm" onClick={saveNote}>Save</Button>
                      <Button variant="ghost" size="sm" onClick={() => setEditMode(false)}>Cancel</Button>
                    </>
                  ) : (
                    <>
                      <Button variant="outline" size="sm" onClick={() => { setEditMode(true); setEditTitle(selectedNote.title); setEditContent(selectedNote.content); }}>Edit</Button>
                      <Button variant="ghost" size="sm" onClick={() => deleteNote(selectedNote.id)}><Trash2 className="h-4 w-4" /></Button>
                    </>
                  )}
                </div>
              </div>
              <div className="flex-1 p-4 overflow-y-auto">
                {editMode ? (
                  <Textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    placeholder="Write your note... (Markdown supported)"
                    className="min-h-full resize-none font-mono"
                  />
                ) : (
                  <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
                    {selectedNote.content || <span className="text-muted-foreground">Empty note. Click Edit to add content.</span>}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <BookMarked className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Select a note to view or edit</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default KnowledgeBase;
