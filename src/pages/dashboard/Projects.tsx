import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Upload, Trash2, Folder, Plus, Download, History, Share2, Copy } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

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

interface ProjectVersion {
  id: string;
  version: number;
  notes: string | null;
  created_at: string;
  snapshot: any;
}

interface ProjectShare {
  id: string;
  token: string;
  access_level: string;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

const ProjectsPage = () => {
  const { user, loading: authLoading } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Project | null>(null);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [shares, setShares] = useState<ProjectShare[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [snapshotOpen, setSnapshotOpen] = useState(false);
  const [snapshotNotes, setSnapshotNotes] = useState("");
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

  const loadProjectDetail = async (project: Project) => {
    setSelected(project);
    setFilesLoading(true);
    const [{ data: fileData }, { data: verData }, { data: shareData }] = await Promise.all([
      supabase
        .from("project_files")
        .select("id, name, storage_path, size_bytes, mime_type, created_at")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("project_versions")
        .select("id, version, notes, created_at, snapshot")
        .eq("project_id", project.id)
        .order("version", { ascending: false }),
      supabase
        .from("project_shares")
        .select("id, token, access_level, expires_at, revoked_at, created_at")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false }),
    ]);
    setFiles((fileData as ProjectFile[]) ?? []);
    setVersions((verData as ProjectVersion[]) ?? []);
    setShares((shareData as ProjectShare[]) ?? []);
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

  const createSnapshot = async () => {
    if (!selected || !user) return;
    const nextVersion = (versions[0]?.version ?? 0) + 1;
    const snapshot = {
      files: files.map((f) => ({
        id: f.id,
        name: f.name,
        storage_path: f.storage_path,
        size_bytes: f.size_bytes,
        mime_type: f.mime_type,
      })),
      captured_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from("project_versions")
      .insert({
        project_id: selected.id,
        version: nextVersion,
        created_by: user.id,
        notes: snapshotNotes.trim() || null,
        snapshot,
      })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setVersions((prev) => [data as ProjectVersion, ...prev]);
    setSnapshotNotes("");
    setSnapshotOpen(false);
    toast.success(`Snapshot v${nextVersion} saved`);
  };

  const createShare = async (accessLevel: "view" | "edit") => {
    if (!selected || !user) return;
    const token = crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("project_shares")
      .insert({
        project_id: selected.id,
        created_by: user.id,
        token,
        access_level: accessLevel,
        expires_at: expiresAt,
      })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setShares((prev) => [data as ProjectShare, ...prev]);
    const url = `${window.location.origin}/projects/shared/${token}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    toast.success("Share link copied | expires in 7 days");
  };

  const revokeShare = async (share: ProjectShare) => {
    const { error } = await supabase
      .from("project_shares")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", share.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setShares((prev) => prev.map((s) => (s.id === share.id ? { ...s, revoked_at: new Date().toISOString() } : s)));
  };

  const copyShareUrl = async (token: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/projects/shared/${token}`);
    toast.success("Link copied");
  };

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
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
                      onClick={() => loadProjectDetail(p)}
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
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      onChange={onUpload}
                    />
                    <Button size="sm" variant="outline" onClick={() => setSnapshotOpen(true)}>
                      <History className="mr-1 h-4 w-4" /> Snapshot
                    </Button>
                    <Button size="sm" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="mr-1 h-4 w-4" /> Upload
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <Tabs defaultValue="files">
                    <TabsList>
                      <TabsTrigger value="files">Files ({files.length})</TabsTrigger>
                      <TabsTrigger value="versions">Versions ({versions.length})</TabsTrigger>
                      <TabsTrigger value="shares">Shares ({shares.filter((s) => !s.revoked_at).length})</TabsTrigger>
                    </TabsList>

                    <TabsContent value="files" className="pt-4">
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
                                  {f.size_bytes ? `${(f.size_bytes / 1024).toFixed(1)} KB` : "-"}
                                  {" | "}
                                  {new Date(f.created_at).toLocaleDateString()}
                                </p>
                              </div>
                              <div className="flex gap-1">
                                <Button size="icon" variant="ghost" onClick={() => downloadFile(f)} aria-label="Download file">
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
                    </TabsContent>

                    <TabsContent value="versions" className="pt-4">
                      {versions.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          No snapshots yet. Capture a snapshot to freeze the current file set.
                        </p>
                      ) : (
                        <ul className="divide-y">
                          {versions.map((v) => (
                            <li key={v.id} className="py-2.5">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Badge variant="outline">v{v.version}</Badge>
                                  <span className="text-xs text-muted-foreground">
                                    {formatDistanceToNow(new Date(v.created_at), { addSuffix: true })}
                                  </span>
                                </div>
                                <span className="text-xs text-muted-foreground">
                                  {Array.isArray(v.snapshot?.files) ? v.snapshot.files.length : 0} files
                                </span>
                              </div>
                              {v.notes && <p className="mt-1 text-sm">{v.notes}</p>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </TabsContent>

                    <TabsContent value="shares" className="pt-4 space-y-3">
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => createShare("view")}>
                          <Share2 className="mr-1 h-4 w-4" /> View link
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => createShare("edit")}>
                          <Share2 className="mr-1 h-4 w-4" /> Edit link
                        </Button>
                      </div>
                      {shares.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No share links yet.</p>
                      ) : (
                        <ul className="divide-y">
                          {shares.map((s) => {
                            const expired = s.expires_at && new Date(s.expires_at) < new Date();
                            const revoked = !!s.revoked_at;
                            return (
                              <li key={s.id} className="flex items-center justify-between py-2 gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <Badge variant="outline" className="text-[10px]">{s.access_level}</Badge>
                                    {revoked && <Badge variant="destructive" className="text-[10px]">revoked</Badge>}
                                    {!revoked && expired && <Badge variant="secondary" className="text-[10px]">expired</Badge>}
                                    {!revoked && !expired && <Badge className="text-[10px]">active</Badge>}
                                  </div>
                                  <code className="mt-1 block truncate text-xs text-muted-foreground">
                                    /projects/shared/{s.token.slice(0, 12)}...
                                  </code>
                                </div>
                                <div className="flex gap-1">
                                  {!revoked && !expired && (
                                    <Button size="icon" variant="ghost" onClick={() => copyShareUrl(s.token)} aria-label="Copy share link">
                                      <Copy className="h-4 w-4" />
                                    </Button>
                                  )}
                                  {!revoked && (
                                    <Button size="icon" variant="ghost" onClick={() => revokeShare(s)} aria-label="Revoke share link">
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </TabsContent>
                  </Tabs>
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

      <Dialog open={snapshotOpen} onOpenChange={setSnapshotOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Capture snapshot v{(versions[0]?.version ?? 0) + 1}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Freezes the current file list ({files.length} files) as a restorable version.
          </p>
          <Textarea
            placeholder="Optional notes about this snapshot"
            value={snapshotNotes}
            onChange={(e) => setSnapshotNotes(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setSnapshotOpen(false)}>Cancel</Button>
            <Button onClick={createSnapshot}>Save snapshot</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProjectsPage;
