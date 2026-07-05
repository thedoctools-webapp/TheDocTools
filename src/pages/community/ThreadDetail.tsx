import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ChevronUp, ChevronDown, ArrowLeft, Pin, Lock } from "lucide-react";
import { useForumThread, useForumPosts, useCreatePost, useVotePost } from "@/hooks/useCommunity";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

export default function ThreadDetail() {
  const { slug = "" } = useParams();
  const { user } = useAuth();
  const [reply, setReply] = useState("");

  const { data: thread, isLoading } = useForumThread(slug);
  const { data: posts } = useForumPosts(thread?.id);
  const createPost = useCreatePost();
  const votePost = useVotePost();

  const handleReply = async () => {
    if (!thread || !reply.trim()) return;
    try {
      await createPost.mutateAsync({ thread_id: thread.id, body: reply.trim() });
      setReply("");
      toast.success("Reply posted");
    } catch (e: any) {
      toast.error(e.message ?? "Failed to reply");
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-4xl">
        <Link to="/community" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to community
        </Link>

        {isLoading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : !thread ? (
          <Card className="p-10 text-center text-muted-foreground">Thread not found.</Card>
        ) : (
          <>
            <div className="mb-6">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {thread.is_pinned && <Pin className="h-4 w-4 text-primary" />}
                {thread.is_locked && <Lock className="h-4 w-4 text-muted-foreground" />}
                {thread.forum_categories && (
                  <Badge variant="secondary">{thread.forum_categories.name}</Badge>
                )}
              </div>
              <h1 className="text-3xl font-bold mb-2">{thread.title}</h1>
              <p className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(thread.created_at), { addSuffix: true })} - {thread.reply_count} replies
              </p>
            </div>

            <Card className="p-5 mb-6 whitespace-pre-wrap">{thread.body}</Card>

            <h2 className="text-lg font-semibold mb-3">Replies</h2>
            <div className="space-y-3 mb-6">
              {!posts?.length ? (
                <p className="text-sm text-muted-foreground">No replies yet.</p>
              ) : (
                posts.map((p: any) => (
                  <Card key={p.id} className="p-4 flex gap-3">
                    <div className="flex flex-col items-center gap-1 text-muted-foreground">
                      <button
                        aria-label="Upvote"
                        onClick={() => votePost.mutate({ post_id: p.id, value: 1, thread_id: thread.id })}
                        className="hover:text-primary"
                        disabled={!user}
                      ><ChevronUp className="h-4 w-4" /></button>
                      <span className="text-xs font-medium">{p.vote_score}</span>
                      <button
                        aria-label="Downvote"
                        onClick={() => votePost.mutate({ post_id: p.id, value: -1, thread_id: thread.id })}
                        className="hover:text-destructive"
                        disabled={!user}
                      ><ChevronDown className="h-4 w-4" /></button>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="whitespace-pre-wrap text-sm">{p.body}</p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {formatDistanceToNow(new Date(p.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  </Card>
                ))
              )}
            </div>

            {thread.is_locked ? (
              <Card className="p-4 text-sm text-muted-foreground text-center">
                <Lock className="h-4 w-4 inline mr-1" /> This thread is locked.
              </Card>
            ) : user ? (
              <Card className="p-4">
                <Textarea
                  placeholder="Write a reply..."
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  rows={4}
                  maxLength={5000}
                />
                <div className="flex justify-end mt-3">
                  <Button onClick={handleReply} disabled={createPost.isPending || !reply.trim()}>
                    {createPost.isPending ? "Posting..." : "Post reply"}
                  </Button>
                </div>
              </Card>
            ) : (
              <Card className="p-4 text-center">
                <Link to="/login"><Button variant="outline">Sign in to reply</Button></Link>
              </Card>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
