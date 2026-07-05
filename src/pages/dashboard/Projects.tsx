import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Upload, Trash2, Folder, Plus, Download } from "lucide-react";
import { toast } from "sonner";

interface Project {
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  created_at: string;
}

interface ProjectFile {
  id: string;
  name: string;
  storage_path: string;
  size_bytes: number | null;
  mime_type: string | null;
  created_at: string;
}

const ProjectsPage = () => {
  const { user, loading: authLoading } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Project | null>(null);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("projects")
        .select("id, name, slug, description, created_at")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false });
      if (cancelled) return;
      setProjects((data as Project[]) ?? []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const loadFiles = async (project: Project) => {
    setSelected(project);
    setFilesLoading(true);
    const { data } = await supabase
      .from("project_files")
      .select("id, name, storage_path, size_bytes, mime_type, created_at")
      .eq("project_id", project.id)
      .order("created_at", { ascending: false });
    setFiles((data as ProjectFile[]) ?? []);
    setFilesLoading(false);
  };

  const createProject = async () => {
    if (!user || !name.trim()) return;
    const { data: ws } = await supabase
      .from("workspace_members")
      .select("workspace_id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();
    if (!ws?.workspace_id) {
      toast.error("No workspace found. Please refresh.");
      return;
    }
    const slug =
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60) || `project-${Date.now()}`;
    const { data, error } = await supabase
      .from("projects")
      .insert({
        name: name.trim(),
        slug: `${slug}-${Math.random().toString(36).slice(2, 6)}`,
        owner_id: user.id,
        workspace_id: ws.workspace_id,
      })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setProjects((prev) => [data as Project, ...prev]);
    setName("");
    setCreateOpen(false);
    toast.success("Project created");
  };

  const onUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selected || !user) return;
    const path = `${selected.id}/${Date.now()}-${file.name}`;
    const { error: upErr } = await supabase.storage
      .from("project-files")
      .upload(path, file, { contentType: file.type });
    if (upErr) {
      toast.error(upErr.message);
      return;
    }
    const { error: dbErr, data } = await supabase
      .from("project_files")
      .insert({
        project_id: selected.id,
        uploaded_by: user.id,
        name: file.name,
        storage_path: path,
        mime_type: file.type,
        size_bytes: file.size,
      })
      .select()
      .single();
    if (dbErr) {
      toast.error(dbErr.message);
      return;
    }
    setFiles((prev) => [data as ProjectFile, ...prev]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    toast.success("File uploaded");
  };

  const deleteFile = async (file: ProjectFile) => {
    await supabase.storage.from("project-files").remove([file.storage_path]);
    await supabase.from("project_files").delete().eq("id", file.id);
    setFiles((prev) => prev.filter((f) => f.id !== file.id));
  };

  const downloadFile = async (file: ProjectFile) => {
    const { data, error } = await supabase.storage
      .from("project-files")
      .createSignedUrl(file.storage_path, 60);
    if (error || !data?.signedUrl) {
      toast.error("Could not generate download link");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener");
  };

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1 py-10">
        <div className="container max-w-6xl grid gap-8 lg:grid-cols-[320px_1fr]">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h1 className="font-display text-2xl font-bold">Projects</h1>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1 h-4 w-4" /> New
              </Button>
            </div>
            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : projects.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-sm text-muted-foreground">
                  No projects yet. Create your first project to upload files.
                </CardContent>
              </Card>
            ) : (
              <ul className="space-y-2">
                {projects.map((p) => (
                  <li key={p.id}>
                    <button
                      onClick={() => loadFiles(p)}
                      className={`w-full rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary/40 ${
                        selected?.id === p.id ? "border-primary" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Folder className="h-4 w-4 text-primary" />
                        <span className="font-medium">{p.name}</span>
                      </div>
                      {p.description && (
                        <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                          {p.description}
                        </p>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            {!selected ? (
              <Card>
                <CardContent className="p-10 text-center text-sm text-muted-foreground">
                  Select a project to view files.
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>{selected.name}</CardTitle>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={onUpload}
                    />
                    <Button size="sm" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="mr-1 h-4 w-4" /> Upload
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {filesLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-12 w-full" />
                      ))}
                    </div>
                  ) : files.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No files yet.</p>
                  ) : (
                    <ul className="divide-y">
                      {files.map((f) => (
                        <li key={f.id} className="flex items-center justify-between py-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{f.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {f.size_bytes
                                ? `${(f.size_bytes / 1024).toFixed(1)} KB`
                                : "—"}{" "}
                              · {new Date(f.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex gap-1">
                            <Button size="icon" variant="ghost" onClick={() => downloadFile(f)}>
                              <Download className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => deleteFile(f)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
      <Footer />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={createProject} disabled={!name.trim()}>
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProjectsPage;
