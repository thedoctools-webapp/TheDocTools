import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Check, X, RotateCw } from "lucide-react";

interface App {
  id: string;
  user_id: string;
  legal_name: string;
  display_name: string;
  country: string;
  website: string | null;
  portfolio_url: string | null;
  categories: string[];
  motivation: string;
  status: string;
  reviewer_notes: string | null;
  created_at: string;
}

const STATUSES = ["submitted", "changes_requested", "approved", "rejected"];

export default function AdminDeveloperApplications() {
  const [apps, setApps] = useState<App[]>([]);
  const [filter, setFilter] = useState("submitted");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const q = supabase.from("developer_applications").select("*").order("created_at", { ascending: false });
    const { data, error } = filter === "all" ? await q : await q.eq("status", filter);
    if (error) toast.error(error.message);
    setApps((data as App[]) ?? []);
    setLoading(false);
  }
  useEffect(() => {
    load();  /* eslint-disable-next-line */
  }, [filter]);

  async function approve(a: App) {
    setBusyId(a.id);
    const { error } = await supabase.rpc("approve_developer_application", {
      p_app_id: a.id,
      p_notes: notes[a.id] ?? null,
    });
    setBusyId(null);
    if (error) return toast.error(error.message);
    toast.success(`Approved ${a.display_name}. Developer role granted.`);
    load();
  }
  async function reject(a: App, status: "rejected" | "changes_requested") {
    setBusyId(a.id);
    const { error } = await supabase.rpc("reject_developer_application", {
      p_app_id: a.id,
      p_notes: notes[a.id] ?? null,
      p_status: status,
    });
    setBusyId(null);
    if (error) return toast.error(error.message);
    toast.success(status === "rejected" ? "Application rejected" : "Changes requested");
    load();
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Developer applications</h1>
        <p className="text-muted-foreground">Review and approve new marketplace developers.</p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {["submitted", "changes_requested", "approved", "rejected", "all"].map((s) => (
          <Button key={s} size="sm" variant={filter === s ? "default" : "outline"} onClick={() => setFilter(s)}>
            {s.replace("_", " ")}
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={load}>
          <RotateCw className="h-4 w-4" />
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : apps.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">No applications in this bucket.</CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {apps.map((a) => (
            <Card key={a.id}>
              <CardHeader className="flex flex-row items-start justify-between space-y-0 gap-4">
                <div>
                  <CardTitle className="text-lg">{a.display_name}</CardTitle>
                  <CardDescription>
                    {a.legal_name} | {a.country} | {new Date(a.created_at).toLocaleDateString()}
                  </CardDescription>
                </div>
                <Badge variant={a.status === "approved" ? "default" : a.status === "rejected" ? "destructive" : "secondary"}>
                  {a.status}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="grid md:grid-cols-2 gap-2">
                  {a.website && (
                    <div>
                      <span className="text-muted-foreground">Website: </span>
                      <a href={a.website} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                        {a.website}
                      </a>
                    </div>
                  )}
                  {a.portfolio_url && (
                    <div>
                      <span className="text-muted-foreground">Portfolio: </span>
                      <a href={a.portfolio_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                        {a.portfolio_url}
                      </a>
                    </div>
                  )}
                </div>
                {a.categories?.length > 0 && (
                  <div className="flex gap-1 flex-wrap">
                    {a.categories.map((c) => (
                      <Badge key={c} variant="outline" className="capitalize">
                        {c}
                      </Badge>
                    ))}
                  </div>
                )}
                <div>
                  <div className="text-muted-foreground text-xs mb-1">Motivation</div>
                  <p className="whitespace-pre-wrap">{a.motivation}</p>
                </div>
                {a.reviewer_notes && (
                  <div className="rounded border border-border/60 bg-muted/40 p-3">
                    <div className="text-xs text-muted-foreground mb-1">Previous reviewer notes</div>
                    <p className="whitespace-pre-wrap">{a.reviewer_notes}</p>
                  </div>
                )}
                {a.status !== "approved" && a.status !== "rejected" && (
                  <>
                    <Textarea
                      rows={2}
                      placeholder="Reviewer notes (optional, shown to applicant)"
                      value={notes[a.id] ?? ""}
                      onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })}
                    />
                    <div className="flex gap-2 justify-end">
                      <Button size="sm" variant="outline" disabled={busyId === a.id} onClick={() => reject(a, "changes_requested")}>
                        Request changes
                      </Button>
                      <Button size="sm" variant="destructive" disabled={busyId === a.id} onClick={() => reject(a, "rejected")}>
                        <X className="h-4 w-4 mr-1" /> Reject
                      </Button>
                      <Button size="sm" disabled={busyId === a.id} onClick={() => approve(a)}>
                        {busyId === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                        Approve
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
