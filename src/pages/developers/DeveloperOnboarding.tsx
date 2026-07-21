import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, CheckCircle2, Clock, XCircle } from "lucide-react";

interface Application {
  id: string;
  status: string;
  legal_name: string;
  display_name: string;
  country: string;
  website: string | null;
  portfolio_url: string | null;
  categories: string[];
  motivation: string;
  reviewer_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
}

const CATEGORY_CHOICES = ["pdf", "image", "text", "developer", "data", "document", "design"];

export default function DeveloperOnboarding() {
  const { user } = useAuth();
  const [app, setApp] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    legal_name: "",
    display_name: "",
    country: "US",
    website: "",
    portfolio_url: "",
    categories: [] as string[],
    motivation: "",
  });

  async function load() {
    if (!user) return setLoading(false);
    const { data } = await supabase
      .from("developer_applications")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    if (data) {
      setApp(data as Application);
      setForm({
        legal_name: data.legal_name,
        display_name: data.display_name,
        country: data.country,
        website: data.website ?? "",
        portfolio_url: data.portfolio_url ?? "",
        categories: data.categories ?? [],
        motivation: data.motivation,
      });
    }
    setLoading(false);
  }
  useEffect(() => {
    load(); /* eslint-disable-next-line */
  }, [user?.id]);

  function toggleCat(c: string) {
    setForm((f) => ({
      ...f,
      categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c],
    }));
  }

  async function submit() {
    if (!user) return;
    if (!form.legal_name.trim() || !form.display_name.trim() || !form.motivation.trim()) {
      return toast.error("Fill legal name, display name, and motivation.");
    }
    setBusy(true);
    const payload = {
      user_id: user.id,
      ...form,
      website: form.website || null,
      portfolio_url: form.portfolio_url || null,
      status: "submitted",
    };
    const { error } = app
      ? await supabase.from("developer_applications").update(payload).eq("id", app.id)
      : await supabase.from("developer_applications").insert(payload);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(app ? "Application updated" : "Application submitted for review");
    load();
  }

  const readOnly = app?.status === "approved" || app?.status === "rejected";
  const statusMeta: Record<string, { icon: JSX.Element; label: string; tone: "default" | "secondary" | "destructive" }> = {
    submitted: { icon: <Clock className="h-4 w-4" />, label: "Under review", tone: "secondary" },
    changes_requested: { icon: <Clock className="h-4 w-4" />, label: "Changes requested", tone: "secondary" },
    approved: { icon: <CheckCircle2 className="h-4 w-4" />, label: "Approved", tone: "default" },
    rejected: { icon: <XCircle className="h-4 w-4" />, label: "Rejected", tone: "destructive" },
  };

  if (loading) {
    return (
      <div className="container mx-auto py-16 flex justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Become a DocTools developer</h1>
        <p className="text-muted-foreground">
          Publish listings to the marketplace, earn revenue share, and access developer-only APIs.
        </p>
      </div>

      {app && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">Application status</CardTitle>
              <CardDescription>Submitted {new Date(app.created_at).toLocaleDateString()}</CardDescription>
            </div>
            <Badge variant={statusMeta[app.status]?.tone ?? "secondary"} className="gap-1">
              {statusMeta[app.status]?.icon}
              {statusMeta[app.status]?.label ?? app.status}
            </Badge>
          </CardHeader>
          {app.reviewer_notes && (
            <CardContent>
              <div className="text-sm">
                <div className="font-medium mb-1">Reviewer notes</div>
                <p className="text-muted-foreground whitespace-pre-wrap">{app.reviewer_notes}</p>
              </div>
            </CardContent>
          )}
          {app.status === "approved" && (
            <CardContent className="flex gap-2">
              <Button asChild>
                <Link to="/developers/payouts">Set up payouts</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/marketplace">Go to marketplace</Link>
              </Button>
            </CardContent>
          )}
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{app ? "Application details" : "Apply"}</CardTitle>
          <CardDescription>
            We manually review each application. No payment provider is required; payouts are handled off-platform via
            the method you configure after approval.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label>Legal name</Label>
              <Input
                value={form.legal_name}
                disabled={readOnly}
                onChange={(e) => setForm({ ...form, legal_name: e.target.value })}
              />
            </div>
            <div>
              <Label>Public display name</Label>
              <Input
                value={form.display_name}
                disabled={readOnly}
                onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              />
            </div>
            <div>
              <Label>Country</Label>
              <Input
                value={form.country}
                disabled={readOnly}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
              />
            </div>
            <div>
              <Label>Website (optional)</Label>
              <Input
                placeholder="https://"
                value={form.website}
                disabled={readOnly}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </div>
            <div className="md:col-span-2">
              <Label>Portfolio / prior work (optional)</Label>
              <Input
                placeholder="GitHub, App Store, etc."
                value={form.portfolio_url}
                disabled={readOnly}
                onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })}
              />
            </div>
          </div>

          <div>
            <Label>Which categories will you publish in?</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {CATEGORY_CHOICES.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={readOnly}
                  onClick={() => toggleCat(c)}
                  className={`rounded-full border px-3 py-1 text-xs capitalize transition ${
                    form.categories.includes(c)
                      ? "bg-primary text-primary-foreground border-primary"
                      : "hover:bg-muted"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>Why do you want to publish on DocTools?</Label>
            <Textarea
              rows={4}
              value={form.motivation}
              disabled={readOnly}
              onChange={(e) => setForm({ ...form, motivation: e.target.value })}
              placeholder="Describe the listings you plan to publish and who they help."
            />
          </div>

          {!readOnly && (
            <div className="flex justify-end">
              <Button onClick={submit} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : app ? "Update application" : "Submit application"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
