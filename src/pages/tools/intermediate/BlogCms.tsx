import { useState } from "react";
import { FileText, Plus, Edit2, Trash2, Save, X, Tag } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";

interface Post {
  id: string;
  title: string;
  content: string;
  category: string;
  createdAt: string;
  updatedAt: string;
}

const categories = ["Technology", "Lifestyle", "Travel", "Food", "Business", "Health"];

const BlogCms = () => {
  const [posts, setPosts] = useLocalStorage<Post[]>("blog-cms-posts", []);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [filterCategory, setFilterCategory] = useState("All");

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("Technology");

  const resetForm = () => {
    setTitle("");
    setContent("");
    setCategory("Technology");
    setEditingPost(null);
    setIsCreating(false);
  };

  const startCreate = () => {
    resetForm();
    setIsCreating(true);
  };

  const startEdit = (post: Post) => {
    setTitle(post.title);
    setContent(post.content);
    setCategory(post.category);
    setEditingPost(post);
    setIsCreating(false);
  };

  const savePost = () => {
    if (!title.trim() || !content.trim()) return;

    if (editingPost) {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === editingPost.id
            ? { ...p, title, content, category, updatedAt: new Date().toISOString() }
            : p
        )
      );
    } else {
      const newPost: Post = {
        id: Date.now().toString(),
        title,
        content,
        category,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setPosts((prev) => [newPost, ...prev]);
    }
    resetForm();
  };

  const deletePost = (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const filteredPosts = filterCategory === "All" ? posts : posts.filter((p) => p.category === filterCategory);

  const isEditing = isCreating || editingPost !== null;

  return (
    <UtilityToolLayout
      title="Blog CMS"
      description="Create, edit, and manage blog posts locally"
      icon={FileText}
      colorClass="bg-blue-500"
    >
      {isEditing ? (
        <div className="space-y-6 max-w-2xl mx-auto">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">{editingPost ? "Edit Post" : "Create New Post"}</h2>
            <Button variant="ghost" onClick={resetForm}>
              <X className="h-4 w-4" /> Cancel
            </Button>
          </div>

          <div className="rounded-xl border bg-card p-6 space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Title</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter post title" />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Category</label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Content</label>
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your post content..."
                className="min-h-[200px]"
              />
            </div>

            <Button onClick={savePost} className="w-full">
              <Save className="h-4 w-4" /> {editingPost ? "Update Post" : "Publish Post"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex justify-between items-center flex-wrap gap-4">
            <div className="flex gap-2 flex-wrap">
              <Button
                variant={filterCategory === "All" ? "default" : "outline"}
                size="sm"
                onClick={() => setFilterCategory("All")}
              >
                All
              </Button>
              {categories.map((c) => (
                <Button
                  key={c}
                  variant={filterCategory === c ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFilterCategory(c)}
                >
                  {c}
                </Button>
              ))}
            </div>
            <Button onClick={startCreate}>
              <Plus className="h-4 w-4" /> New Post
            </Button>
          </div>

          {filteredPosts.length === 0 ? (
            <div className="text-center py-12 rounded-xl border bg-card">
              <FileText className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No posts yet. Create your first post!</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredPosts.map((post) => (
                <div key={post.id} className="rounded-xl border bg-card p-6">
                  <div className="flex items-start justify-between mb-3">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded">
                      <Tag className="h-3 w-3" /> {post.category}
                    </span>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => startEdit(post)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => deletePost(post.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{post.title}</h3>
                  <p className="text-muted-foreground text-sm line-clamp-3 mb-3">{post.content}</p>
                  <p className="text-xs text-muted-foreground">
                    Updated {new Date(post.updatedAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </UtilityToolLayout>
  );
};

export default BlogCms;
