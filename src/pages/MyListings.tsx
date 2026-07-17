// Wave 26 | Developer view: own marketplace listings + submit new versions.
import { useState } from "react";
import { Link } from "react-router-dom";
import { Package, GitCommit, Plus } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useMyListings,
  useListingVersions,
  useSubmitListingVersion,
  useCreateListing,
  type ListingVersionRow,
} from "@/hooks/useListingVersions";

function NewListingDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState("");
  const create = useCreateListing();

  const onCreate = async () => {
    if (!name.trim() || !slug.trim()) return;
    await create.mutateAsync({
      name: name.trim(),
      slug: slug.trim(),
      description: description.trim() || undefined,
      category: category.trim() || undefined,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
    });
    setName(""); setSlug(""); setDescription(""); setCategory(""); setTags("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4 mr-1" /> New listing
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create marketplace listing</DialogTitle>
          <DialogDescription>Draft a new listing. Submit a version to enter admin review.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="l-name">Name</Label>
            <Input id="l-name" value={name} onChange={(e) => {
              setName(e.target.value);
              if (!slug) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
            }} placeholder="My Awesome Tool" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="l-slug">Slug</Label>
            <Input id="l-slug" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="my-awesome-tool" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="l-desc">Description</Label>
            <Textarea id="l-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does this tool do?" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="l-cat">Category</Label>
              <Input id="l-cat" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="pdf" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="l-tags">Tags (comma)</Label>
              <Input id="l-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="ai, ocr" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={onCreate} disabled={create.isPending || !name.trim() || !slug.trim()}>
            {create.isPending ? "Creating..." : "Create draft"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const badge = (s: string): "default" | "secondary" | "destructive" | "outline" => {
  if (s === "approved" || s === "published") return "default";
  if (s === "rejected") return "destructive";
  if (s === "submitted" || s === "in_review" || s === "pending") return "secondary";
  return "outline";
};

function VersionRow({ v }: { v: ListingVersionRow }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-md border p-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <GitCommit className="h-4 w-4 text-muted-foreground shrink-0" />
          <span className="font-mono text-sm font-medium">v{v.version}</span>
          <Badge variant={badge(v.status)}>{v.status}</Badge>
        </div>
        {v.changelog && <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{v.changelog}</p>}
        {v.review_notes && (
          <p className="mt-1 text-xs">
            <span className="text-muted-foreground">Reviewer notes | </span>
            <span>{v.review_notes}</span>
          </p>
        )}
      </div>
      <span className="text-xs text-muted-foreground shrink-0">
        {new Date(v.created_at).toLocaleDateString()}
      </span>
    </div>
  );
}

function ListingCard({ listing }: { listing: { id: string; name: string; slug: string; status: string } }) {
  const { data: versions, isLoading } = useListingVersions(listing.id);
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState("");
  const [changelog, setChangelog] = useState("");
  const submit = useSubmitListingVersion();

  const onSubmit = async () => {
    if (!version.trim()) return;
    await submit.mutateAsync({ listing_id: listing.id, version: version.trim(), changelog: changelog.trim() || undefined });
    setVersion("");
    setChangelog("");
    setOpen(false);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="text-lg truncate">{listing.name}</CardTitle>
            <CardDescription className="font-mono text-xs">{listing.slug}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={badge(listing.status)}>{listing.status}</Badge>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <Plus className="h-4 w-4 mr-1" /> Version
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Submit new version</DialogTitle>
                  <DialogDescription>Submits for admin review. Approved versions become installable.</DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="v-num">Version</Label>
                    <Input id="v-num" placeholder="1.2.0" value={version} onChange={(e) => setVersion(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="v-log">Changelog</Label>
                    <Textarea id="v-log" rows={4} value={changelog} onChange={(e) => setChangelog(e.target.value)} placeholder="What changed?" />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button onClick={onSubmit} disabled={submit.isPending || !version.trim()}>
                    {submit.isPending ? "Submitting..." : "Submit for review"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : !versions?.length ? (
          <p className="text-sm text-muted-foreground">No versions yet. Submit the first one to enter review.</p>
        ) : (
          versions.slice(0, 5).map((v) => <VersionRow key={v.id} v={v} />)
        )}
      </CardContent>
    </Card>
  );
}

export default function MyListings() {
  const { data: listings, isLoading } = useMyListings();

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-10">
        <div className="container max-w-4xl">
          <header className="mb-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Package className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight">My marketplace listings</h1>
                <p className="text-muted-foreground text-sm">Submit new versions and track their review status.</p>
              </div>
            </div>
            <NewListingDialog />
          </header>

          {isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : !listings?.length ? (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <p className="text-muted-foreground">You don't own any listings yet.</p>
                <div className="flex items-center justify-center gap-2">
                  <NewListingDialog />
                  <Button asChild variant="outline">
                    <Link to="/marketplace">Browse marketplace</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {listings.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
