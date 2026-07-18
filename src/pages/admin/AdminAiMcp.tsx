// Wave K | Admin: register external MCP servers agents can federate to.
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";

interface McpServer {
  id: string;
  tenant_id: string | null;
  slug: string;
  name: string;
  description: string | null;
  url: string;
  auth_header_name: string | null;
  auth_token: string | null;
  allowed_tools: string[];
  is_active: boolean;
  created_at: string;
}

const empty = {
  slug: "",
  name: "",
  description: "",
  url: "",
  auth_header_name: "Authorization",
  auth_token: "",
  allowed_tools: "",
  is_active: true,
  tenant_id: "",
};

export default function AdminAiMcp() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<McpServer | null>(null);
  const [form, setForm] = useState({ ...empty });

  const { data: servers = [], isLoading } = useQuery({
    queryKey: ["ai-mcp-servers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_mcp_servers")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as McpServer[];
    },
  });

  const upsert = useMutation({
    mutationFn: async () => {
      const payload = {
        slug: form.slug.trim(),
        name: form.name.trim(),
        description: form.description.trim() || null,
        url: form.url.trim(),
        auth_header_name: form.auth_header_name.trim() || null,
        auth_token: form.auth_token.trim() || null,
        allowed_tools: form.allowed_tools
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        is_active: form.is_active,
        tenant_id: form.tenant_id.trim() || null,
      };
      if (editing) {
        const { error } = await supabase.from("ai_mcp_servers").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("ai_mcp_servers").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editing ? "MCP server updated" : "MCP server registered");
      qc.invalidateQueries({ queryKey: ["ai-mcp-servers"] });
      setOpen(false);
      setEditing(null);
      setForm({ ...empty });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ai_mcp_servers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Server removed");
      qc.invalidateQueries({ queryKey: ["ai-mcp-servers"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggle = useMutation({
    mutationFn: async (s: McpServer) => {
      const { error } = await supabase
        .from("ai_mcp_servers")
        .update({ is_active: !s.is_active })
        .eq("id", s.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-mcp-servers"] }),
  });

  function openCreate() {
    setEditing(null);
    setForm({ ...empty });
    setOpen(true);
  }
  function openEdit(s: McpServer) {
    setEditing(s);
    setForm({
      slug: s.slug,
      name: s.name,
      description: s.description ?? "",
      url: s.url,
      auth_header_name: s.auth_header_name ?? "Authorization",
      auth_token: s.auth_token ?? "",
      allowed_tools: (s.allowed_tools ?? []).join(", "),
      is_active: s.is_active,
      tenant_id: s.tenant_id ?? "",
    });
    setOpen(true);
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <SEOHead title="Admin | MCP Servers" description="Register external MCP servers for agent tool federation." />
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">MCP Servers</h1>
          <p className="text-muted-foreground text-sm mt-1">
            External Model Context Protocol servers the agent runtime can call as tools.
          </p>
        </div>
        <Button onClick={openCreate}>Register server</Button>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading|</p>
      ) : servers.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">
          No MCP servers registered yet.
        </Card>
      ) : (
        <div className="space-y-3">
          {servers.map((s) => (
            <Card key={s.id} className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{s.name}</span>
                    <Badge variant="outline" className="font-mono text-xs">{s.slug}</Badge>
                    {s.tenant_id ? (
                      <Badge variant="secondary" className="text-xs">tenant-scoped</Badge>
                    ) : (
                      <Badge className="text-xs">global</Badge>
                    )}
                    {!s.is_active && <Badge variant="destructive" className="text-xs">inactive</Badge>}
                  </div>
                  {s.description && (
                    <p className="text-sm text-muted-foreground mt-1">{s.description}</p>
                  )}
                  <p className="text-xs font-mono text-muted-foreground mt-1 truncate">{s.url}</p>
                  {s.allowed_tools?.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Allowed: {s.allowed_tools.join(", ")}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Switch checked={s.is_active} onCheckedChange={() => toggle.mutate(s)} />
                  <Button size="sm" variant="outline" onClick={() => openEdit(s)}>Edit</Button>
                  <Button size="sm" variant="destructive" onClick={() => remove.mutate(s.id)}>
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit MCP server" : "Register MCP server"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Slug</Label>
              <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="e.g. notion" />
            </div>
            <div>
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Notion MCP" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} rows={2}
                onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <Label>MCP endpoint URL</Label>
              <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://mcp.example.com/mcp" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Auth header</Label>
                <Input value={form.auth_header_name}
                  onChange={(e) => setForm({ ...form, auth_header_name: e.target.value })} />
              </div>
              <div>
                <Label>Auth token</Label>
                <Input type="password" value={form.auth_token}
                  onChange={(e) => setForm({ ...form, auth_token: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Allowed tools (comma-separated, blank = all)</Label>
              <Input value={form.allowed_tools}
                onChange={(e) => setForm({ ...form, allowed_tools: e.target.value })}
                placeholder="search, fetch_page" />
            </div>
            <div>
              <Label>Tenant ID (blank = global)</Label>
              <Input value={form.tenant_id}
                onChange={(e) => setForm({ ...form, tenant_id: e.target.value })} />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={form.is_active}
                onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
              <Label>Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={upsert.isPending || !form.slug || !form.name || !form.url}
              onClick={() => upsert.mutate()}>
              {editing ? "Save" : "Register"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
