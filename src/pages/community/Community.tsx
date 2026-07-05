import { useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Pin, Plus, Lock } from "lucide-react";
import { useForumCategories, useForumThreads, useCreateThread } from "@/hooks/useCommunity";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

export default function Community() {
  const { user } = useAuth();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newCategory, setNewCategory] = useState("");

  const { data: categories } = useForumCategories();
  const { data: threads, isLoading } = useForumThreads(categoryId);
  const createThread = useCreateThread();

  const handleCreate = async () => {
    if (!newTitle.trim() || !newBody.trim() || !newCategory) {
      toast.error("Please fill in all fields");
      return;
    }
    try {
      await createThread.mutateAsync({
        category_id: newCategory,
        title: newTitle.trim(),
        body: newBody.trim(),
      });
      toast.success("Thread posted");
      setDialogOpen(false);
      setNewTitle("");
      setNewBody("");
    } catch (e: any) {
      toast.error(e.message ?? "Failed to post");
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-5xl">
        <div className="flex items-start justify-between mb-8 gap-4 flex-wrap">
          <div>
            <h1 className="text-4xl font-bold mb-2">Community</h1>
            <p className="text-muted-foreground">Discuss tools, share tips, request features.</p>
          </div>
          {user ? (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="h-4 w-4 mr-2" /> New thread</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Start a new thread</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <Select value={newCategory} onValueChange={setNewCategory}>
                    <SelectTrigger><SelectValue placeholder="Choose a category" /></SelectTrigger>
                    <SelectContent>
                      {categories?.map((c: any) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder="Thread title"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    maxLength={140}
                  />
                  <Textarea
                    placeholder="What's on your mind?"
                    value={newBody}
                    onChange={(e) => setNewBody(e.target.value)}
                    rows={6}
                    maxLength={5000}
                  />
                </div>
                <DialogFooter>
                  <Button onClick={handleCreate} disabled={createThread.isPending}>
                    {createThread.isPending ? "Posting..." : "Post thread"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          ) : (
            <Link to="/login"><Button variant="outline">Sign in to post</Button></Link>
          )}
        </div>

        <div className="flex gap-2 flex-wrap mb-6">
          <Button
            variant={categoryId === null ? "default" : "outline"}
            size="sm"
            onClick={() => setCategoryId(null)}
          >All</Button>
          {categories?.map((c: any) => (
            <Button
              key={c.id}
              variant={categoryId === c.id ? "default" : "outline"}
              size="sm"
              onClick={() => setCategoryId(c.id)}
            >{c.name}</Button>
          ))}
        </div>

        {isLoading ? (
          <p className="text-muted-foreground">Loading threads...</p>
        ) : !threads?.length ? (
          <Card className="p-10 text-center text-muted-foreground">
            No threads yet. Be the first to start a discussion.
          </Card>
        ) : (
          <div className="space-y-3">
            {threads.map((t: any) => (
              <Link key={t.id} to={`/community/${t.slug}`}>
                <Card className="p-4 hover:border-primary transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        {t.is_pinned && <Pin className="h-3 w-3 text-primary" />}
                        {t.is_locked && <Lock className="h-3 w-3 text-muted-foreground" />}
                        <h3 className="font-semibold truncate">{t.title}</h3>
                        {t.forum_categories && (
                          <Badge variant="secondary" className="text-xs">{t.forum_categories.name}</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">{t.body}</p>
                    </div>
                    <div className="text-right text-xs text-muted-foreground shrink-0">
                      <div className="flex items-center gap-1 justify-end">
                        <MessageSquare className="h-3 w-3" /> {t.reply_count}
                      </div>
                      <div className="mt-1">
                        {formatDistanceToNow(new Date(t.last_activity_at), { addSuffix: true })}
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
