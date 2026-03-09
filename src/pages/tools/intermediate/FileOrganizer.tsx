import { useState } from "react";
import { FolderOpen, Plus, Trash2, FolderPlus, Tag, Search, File, Folder } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";

interface FileItem {
  id: string;
  name: string;
  type: "file" | "folder";
  parentId: string | null;
  tags: string[];
  createdAt: string;
}

const FileOrganizer = () => {
  const [files, setFiles] = useLocalStorage<FileItem[]>("file-organizer", [
    { id: "1", name: "Documents", type: "folder", parentId: null, tags: [], createdAt: new Date().toISOString() },
    { id: "2", name: "Images", type: "folder", parentId: null, tags: [], createdAt: new Date().toISOString() },
    { id: "3", name: "report.pdf", type: "file", parentId: "1", tags: ["work", "important"], createdAt: new Date().toISOString() },
    { id: "4", name: "photo.jpg", type: "file", parentId: "2", tags: ["personal"], createdAt: new Date().toISOString() },
  ]);
  const [currentFolder, setCurrentFolder] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newTag, setNewTag] = useState("");
  const [addingType, setAddingType] = useState<"file" | "folder" | null>(null);

  const allTags = [...new Set(files.flatMap((f) => f.tags))];

  const getPath = () => {
    const path: FileItem[] = [];
    let folderId = currentFolder;
    while (folderId) {
      const folder = files.find((f) => f.id === folderId);
      if (folder) {
        path.unshift(folder);
        folderId = folder.parentId;
      } else break;
    }
    return path;
  };

  const currentItems = files.filter((f) => {
    if (search) {
      return f.name.toLowerCase().includes(search.toLowerCase());
    }
    if (selectedTag) {
      return f.tags.includes(selectedTag);
    }
    return f.parentId === currentFolder;
  });

  const addItem = () => {
    if (!newName.trim() || !addingType) return;
    const newItem: FileItem = {
      id: Date.now().toString(),
      name: newName,
      type: addingType,
      parentId: currentFolder,
      tags: newTag ? [newTag] : [],
      createdAt: new Date().toISOString(),
    };
    setFiles((prev) => [...prev, newItem]);
    setNewName("");
    setNewTag("");
    setAddingType(null);
  };

  const deleteItem = (id: string) => {
    const deleteRecursive = (itemId: string) => {
      const children = files.filter((f) => f.parentId === itemId);
      children.forEach((c) => deleteRecursive(c.id));
      setFiles((prev) => prev.filter((f) => f.id !== itemId));
    };
    deleteRecursive(id);
  };

  const addTagToFile = (fileId: string, tag: string) => {
    if (!tag.trim()) return;
    setFiles((prev) => prev.map((f) => 
      f.id === fileId && !f.tags.includes(tag) 
        ? { ...f, tags: [...f.tags, tag] }
        : f
    ));
  };

  const removeTagFromFile = (fileId: string, tag: string) => {
    setFiles((prev) => prev.map((f) => 
      f.id === fileId ? { ...f, tags: f.tags.filter((t) => t !== tag) } : f
    ));
  };

  return (
    <UtilityToolLayout
      title="File Organizer"
      description="Categorize files with folders and tags"
      icon={FolderOpen}
      colorClass="bg-amber-500"
    >
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="lg:col-span-1 space-y-4">
          <div className="rounded-xl border bg-card p-4">
            <h3 className="font-semibold mb-3">Tags</h3>
            <div className="space-y-1">
              <button
                onClick={() => { setSelectedTag(null); setSearch(""); }}
                className={cn("w-full text-left px-3 py-2 rounded-lg text-sm", !selectedTag && "bg-primary text-primary-foreground")}
              >
                All Files
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => { setSelectedTag(tag); setSearch(""); setCurrentFolder(null); }}
                  className={cn("w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2", selectedTag === tag && "bg-primary text-primary-foreground")}
                >
                  <Tag className="h-3 w-3" /> {tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search files..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setSelectedTag(null); }}
                className="pl-9"
              />
            </div>
            <Button variant="outline" onClick={() => setAddingType("folder")}><FolderPlus className="h-4 w-4" /> Folder</Button>
            <Button onClick={() => setAddingType("file")}><Plus className="h-4 w-4" /> File</Button>
          </div>

          {!search && !selectedTag && (
            <div className="flex items-center gap-2 text-sm">
              <button onClick={() => setCurrentFolder(null)} className="text-primary hover:underline">Root</button>
              {getPath().map((folder) => (
                <span key={folder.id} className="flex items-center gap-2">
                  <span>/</span>
                  <button onClick={() => setCurrentFolder(folder.id)} className="text-primary hover:underline">{folder.name}</button>
                </span>
              ))}
            </div>
          )}

          {addingType && (
            <div className="rounded-xl border bg-card p-4 flex gap-2">
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={`${addingType} name`} />
              {addingType === "file" && (
                <Input value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="Tag (optional)" className="w-32" />
              )}
              <Button onClick={addItem}>Add</Button>
              <Button variant="ghost" onClick={() => setAddingType(null)}>Cancel</Button>
            </div>
          )}

          <div className="rounded-xl border bg-card">
            {currentItems.length === 0 ? (
              <p className="p-8 text-center text-muted-foreground">
                {search ? "No files found" : "Empty folder"}
              </p>
            ) : (
              <div className="divide-y">
                {currentItems.sort((a, b) => (a.type === b.type ? 0 : a.type === "folder" ? -1 : 1)).map((item) => (
                  <div key={item.id} className="flex items-center gap-3 p-4">
                    {item.type === "folder" ? (
                      <button onClick={() => { setCurrentFolder(item.id); setSearch(""); setSelectedTag(null); }} className="flex items-center gap-3 flex-1 text-left">
                        <Folder className="h-5 w-5 text-yellow-500" />
                        <span className="font-medium">{item.name}</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-3 flex-1">
                        <File className="h-5 w-5 text-blue-500" />
                        <div>
                          <p className="font-medium">{item.name}</p>
                          <div className="flex gap-1 mt-1">
                            {item.tags.map((tag) => (
                              <button
                                key={tag}
                                onClick={() => removeTagFromFile(item.id, tag)}
                                className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded hover:bg-red-100 hover:text-red-600"
                              >
                                {tag} ×
                              </button>
                            ))}
                            <input
                              type="text"
                              placeholder="+tag"
                              className="text-xs w-12 bg-transparent border-b border-dashed"
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  addTagToFile(item.id, (e.target as HTMLInputElement).value);
                                  (e.target as HTMLInputElement).value = "";
                                }
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                    <Button variant="ghost" size="icon" onClick={() => deleteItem(item.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default FileOrganizer;
