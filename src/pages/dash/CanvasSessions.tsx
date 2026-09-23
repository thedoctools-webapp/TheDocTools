// Phase 7 | Saved Canvas sessions (Pro/Team). Stores the tab layout only |
// no file bytes are ever written to the database.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeading, EmptyState } from "./dashUi";

const CanvasSessions = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState("");

  const key = ["dash-canvas", user?.id];
  const { data = [] } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data } = await supabase
        .from("canvas_sessions")
        .select("id, name, tabs_json, updated_at")
        .eq("user_id", user!.id)
        .order("updated_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  const create = useMutation({
    mutationFn: async () => {
      await supabase.from("canvas_sessions").insert({
        user_id: user!.id,
        name: name.trim() || "Untitled session",
        tabs_json: [],
      });
    },
    onSuccess: () => {
      setName("");
      qc.invalidateQueries({ queryKey: key });
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("canvas_sessions").delete().eq("id", id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  return (
    <>
      <PageHeading
        title="Canvas sessions"
        description="Reopen a saved layout of tools. Only the layout is stored, never your files."
      />

      <div className="mb-6 flex flex-wrap gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New session name"
          aria-label="New session name"
          className="max-w-xs"
        />
        <Button onClick={() => create.mutate()} disabled={create.isPending}>
          Save session
        </Button>
      </div>

      {data.length === 0 ? (
        <EmptyState title="No saved sessions" hint="Name a session above to keep a layout." />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {data.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{s.name}</p>
                <p className="text-xs text-muted-foreground">
                  Updated {new Date(s.updated_at).toLocaleString()}
                </p>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="min-h-11 min-w-11"
                    aria-label={`Delete ${s.name}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this session?</AlertDialogTitle>
                    <AlertDialogDescription>
                      The saved layout will be removed. This cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => remove.mutate(s.id)}>Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

export default CanvasSessions;
