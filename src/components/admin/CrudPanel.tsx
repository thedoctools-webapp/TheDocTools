import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";

type Row = Record<string, any>;

interface Props {
  table: string;
  displayColumns: string[];
  orderBy?: { column: string; ascending?: boolean };
  editable?: boolean;
  creatable?: boolean;
  deletable?: boolean;
  template?: Record<string, any>;
  pageSize?: number;
}

export default function CrudPanel({
  table,
  displayColumns,
  orderBy = { column: "created_at", ascending: false },
  editable = true,
  creatable = true,
  deletable = true,
  template = {},
  pageSize = 50,
}: Props) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Row | null>(null);
  const [creating, setCreating] = useState<Row | null>(null);
  const [filter, setFilter] = useState("");

  const { data = [], isLoading } = useQuery({
    queryKey: ["crud", table],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from(table)
        .select("*")
        .order(orderBy.column, { ascending: orderBy.ascending ?? false })
        .limit(pageSize);
      if (error) throw error;
      return (data || []) as Row[];
    },
    staleTime: 30_000,
  });

  const saveMut = useMutation({
    mutationFn: async (payload: { row: Row; isNew: boolean }) => {
      const { row, isNew } = payload;
      if (isNew) {
        const { error } = await (supabase as any).from(table).insert(row);
        if (error) throw error;
      } else {
        const { id, ...rest } = row;
        const { error } = await (supabase as any).from(table).update(rest).eq("id", id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crud", table] });
      toast.success("Saved");
      setEditing(null);
      setCreating(null);
    },
    onError: (e: any) => toast.error(e.message || "Save failed"),
  });

  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from(table).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crud", table] });
      toast.success("Deleted");
    },
    onError: (e: any) => toast.error(e.message || "Delete failed"),
  });

  const filtered = filter
    ? data.filter((r) => JSON.stringify(r).toLowerCase().includes(filter.toLowerCase()))
    : data;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Input
          placeholder="Filter..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="max-w-xs"
        />
        {creatable && (
          <Button size="sm" onClick={() => setCreating({ ...template })}>
            <Plus className="h-4 w-4 mr-1" /> New
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading...
        </div>
      ) : (
        <div className="rounded-md border overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                {displayColumns.map((c) => (
                  <th key={c} className="px-3 py-2 text-left font-medium">{c}</th>
                ))}
                <th className="px-3 py-2 w-24" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t hover:bg-muted/30">
                  {displayColumns.map((c) => (
                    <td key={c} className="px-3 py-2 max-w-xs truncate">
                      {formatCell(r[c])}
                    </td>
                  ))}
                  <td className="px-3 py-2 flex gap-1 justify-end">
                    {editable && (
                      <Button size="icon" variant="ghost" onClick={() = aria-label="Edit row"> setEditing(r)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {deletable && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          if (confirm("Delete this row?")) delMut.mutate(r.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={displayColumns.length + 1} className="px-3 py-6 text-center text-muted-foreground">
                    No rows
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <RowDialog
        title={editing ? "Edit row" : "New row"}
        open={!!editing || !!creating}
        row={editing || creating}
        onClose={() => {
          setEditing(null);
          setCreating(null);
        }}
        onSave={(row) => saveMut.mutate({ row, isNew: !editing })}
        saving={saveMut.isPending}
      />
    </div>
  );
}

function formatCell(v: any) {
  if (v == null) return "-";
  if (typeof v === "boolean") return v ? "✓" : "✗";
  if (typeof v === "object") return JSON.stringify(v).slice(0, 80);
  const s = String(v);
  return s.length > 80 ? s.slice(0, 80) + "..." : s;
}

function RowDialog({
  title,
  open,
  row,
  onClose,
  onSave,
  saving,
}: {
  title: string;
  open: boolean;
  row: Row | null;
  onClose: () => void;
  onSave: (row: Row) => void;
  saving: boolean;
}) {
  const [text, setText] = useState("");

  // reset on open
  if (open && text === "" && row) {
    setText(JSON.stringify(row, null, 2));
  }
  if (!open && text !== "") {
    setText("");
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={20}
          className="font-mono text-xs"
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={saving}
            onClick={() => {
              try {
                const parsed = JSON.parse(text);
                onSave(parsed);
              } catch (e: any) {
                toast.error("Invalid JSON: " + e.message);
              }
            }}
          >
            {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
