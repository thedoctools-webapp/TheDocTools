// Marketplace publisher: developers create and manage their own listings +
// versions. Publishing to "published" makes the listing visible in /marketplace.
import { useEffect, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Store, Plus, ExternalLink, Send } from "lucide-react";
import { toast } from "sonner";

interface Listing {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string | null;
  status: string;
  price_cents: number | null;
  currency: string | null;
  created_at: string;
}

interface Version {
  id: string;
  listing_id: string;
  version: string;
  changelog: string | null;
  status: string;
  created_at: string;
}

const STATUS_COLORS: Record<string, string> = {
  draft: "secondary",
  pending_review: "outline",
  published: "default",
  rejected: "destructive",
  archived: "secondary",
};

export default function MarketplacePublish() {
  const { user, loading: authLoading } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [versions, setVersions] = useState<Record<string, Version[]>>({});
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState<Listing | null>(null);
  const [form, setForm] = useState({ name: "", description: "", category: "" });
  const [versionForm, setVersionForm] = useState({ version: "", changelog: "" });

  const refresh = async () => {
    if (!user) return;
    const { data: ls } = await supabase
      .from("marketplace_listings")
      .select("id, slug, name, description, category, status, price_cents, currency, created_at")
      .eq("developer_id", user.id)
      .order("created_at", { ascending: false });
    const list = (ls as Listing[]) ?? [];
    setListings(list);

    if (list.length) {
      const { data: vs } = await supabase
        .from("listing_versions")
        .select("id, listing_id, version, changelog, status, created_at")
        .in("listing_id", list.map((l) => l.id))
        .order("created_at", { ascending: false });
      const grouped: Record<string, Version[]> = {};
      ((vs as Version[]) ?? []).forEach((v) => {
        (grouped[v.listing_id] ??= []).push(v);
      });
      setVersions(grouped);
    }
    setLoading(false);
  };

  useEffect(() => { refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user]);

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const createListing = async () => {
    const name = form.name.trim();
    if (!name) return;
    const slug =
      (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || `listing-${Date.now()}`) +
      "-" + Math.random().toString(36).slice(2, 6);
    const { error } = await supabase.from("marketplace_listings").insert({
      developer_id: user.id,
      slug,
      name,
      description: form.description.trim() || null,
      category: form.category.trim() || null,
      status: "draft",
    });
    if (error) { toast.error(error.message); return; }
    setForm({ name: "", description: "", category: "" });
    setCreateOpen(false);
    await refresh();
    toast.success("Listing created as draft");
  };

  const submitForReview = async (l: Listing) => {
    const { error } = await supabase
      .from("marketplace_listings")
      .update({ status: "pending_review" })
      .eq("id", l.id);
    if (error) { toast.error(error.message); return; }
    await refresh();
    toast.success("Submitted for review");
  };

  const publishVersion = async () => {
    if (!versionOpen || !versionForm.version.trim()) return;
    const { error } = await supabase.from("listing_versions").insert({
      listing_id: versionOpen.id,
      version: versionForm.version.trim(),
      changelog: versionForm.changelog.trim() || null,
      status: "draft",
      manifest: {},
    });
    if (error) { toast.error(error.message); return; }
    setVersionForm({ version: "", changelog: "" });
    setVersionOpen(null);
    await refresh();
    toast.success("Version added");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-10">
        <div className="container max-w-4xl space-y-6">
          <div className="flex items-end justify-between flex-wrap gap-3">
            <div>
              <h1 className="font-display text-3xl font-bold flex items-center gap-2">
                <Store className="h-7 w-7 text-primary" /> Publisher dashboard
              </h1>
              <p className="text-muted-foreground mt-1">
                Create marketplace listings and ship new versions.
              </p>
            </div>
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link to="/marketplace">Browse marketplace <ExternalLink className="ml-1 h-3 w-3" /></Link>
              </Button>
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1 h-4 w-4" /> New listing
              </Button>
            </div>
          </div>

          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : listings.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center text-muted-foreground">
                <p>No listings yet.</p>
                <p className="text-xs mt-1">Create your first listing to sell tools in the marketplace.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {listings.map((l) => (
                <Card key={l.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <CardTitle className="text-lg">{l.name}</CardTitle>
                        <CardDescription>
                          <code className="text-xs">/marketplace/{l.slug}</code>
                          {l.category && ` | ${l.category}`}
                        </CardDescription>
                      </div>
                      <Badge variant={(STATUS_COLORS[l.status] as any) ?? "outline"}>{l.status}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {l.description && <p className="text-sm text-muted-foreground">{l.description}</p>}
                    <div>
                      <div className="text-xs font-semibold uppercase text-muted-foreground mb-1.5">
                        Versions ({versions[l.id]?.length ?? 0})
                      </div>
                      {versions[l.id]?.length ? (
                        <ul className="text-xs space-y-1">
                          {versions[l.id].slice(0, 4).map((v) => (
                            <li key={v.id} className="flex items-center gap-2">
                              <Badge variant="outline" className="text-[10px]">v{v.version}</Badge>
                              <Badge variant="secondary" className="text-[10px]">{v.status}</Badge>
                              {v.changelog && <span className="text-muted-foreground truncate">{v.changelog}</span>}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-muted-foreground">No versions yet.</p>
                      )}
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      <Button size="sm" variant="outline" onClick={() => setVersionOpen(l)}>
                        <Plus className="mr-1 h-3.5 w-3.5" /> New version
                      </Button>
                      {l.status === "draft" && (
                        <Button size="sm" onClick={() => submitForReview(l)}>
                          <Send className="mr-1 h-3.5 w-3.5" /> Submit for review
                        </Button>
                      )}
                      {l.status === "published" && (
                        <Button size="sm" variant="ghost" asChild>
                          <Link to={`/marketplace/${l.slug}`}>View public listing</Link>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New listing</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Listing name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input placeholder="Category (optional)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <Textarea placeholder="Short description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={createListing} disabled={!form.name.trim()}>Create draft</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!versionOpen} onOpenChange={(o) => !o && setVersionOpen(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add version | {versionOpen?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Version (e.g. 1.2.0)" value={versionForm.version} onChange={(e) => setVersionForm({ ...versionForm, version: e.target.value })} />
            <Textarea placeholder="Changelog" value={versionForm.changelog} onChange={(e) => setVersionForm({ ...versionForm, changelog: e.target.value })} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVersionOpen(null)}>Cancel</Button>
            <Button onClick={publishVersion} disabled={!versionForm.version.trim()}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
