// Full notifications list. Linked from the header bell.
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Bell, Check, Trash2, CheckCheck, Settings } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Navigate } from "react-router-dom";

type Notification = {
  id: string;
  type: string;
  title: string | null;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

export default function Notifications() {
  const { user, loading: authLoading } = useAuth();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["notifications-page", user?.id, filter],
    enabled: !!user,
    queryFn: async () => {
      let q = supabase
        .from("notifications")
        .select("id, type, title, body, link, read_at, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (filter === "unread") q = q.is("read_at", null);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as Notification[];
    },
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["notifications-page"] });
    qc.invalidateQueries({ queryKey: ["notifications"] });
  };

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const markAll = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("user_id", user!.id)
        .is("read_at", null);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "All marked as read" });
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const unreadCount = items.filter((n) => !n.read_at).length;

  return (
    <div className="container max-w-3xl py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Bell className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Notifications</h1>
            <p className="text-muted-foreground text-sm mt-1">
              {unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
              <CheckCheck className="h-4 w-4 mr-2" /> Mark all read
            </Button>
          )}
          <Button asChild variant="ghost" size="sm">
            <Link to="/settings/notifications">
              <Settings className="h-4 w-4 mr-2" /> Preferences
            </Link>
          </Button>
        </div>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as "all" | "unread")}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">
            Unread {unreadCount > 0 && <Badge variant="secondary" className="ml-2">{unreadCount}</Badge>}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="space-y-2">
        {isLoading &&
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}

        {!isLoading && items.length === 0 && (
          <Card className="p-12 text-center">
            <Bell className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">
              {filter === "unread" ? "No unread notifications." : "No notifications yet."}
            </p>
          </Card>
        )}

        {items.map((n) => {
          const inner = (
            <div className={`flex-1 min-w-0 ${n.read_at ? "opacity-70" : ""}`}>
              <div className="flex items-center gap-2">
                {!n.read_at && <span className="h-2 w-2 rounded-full bg-primary flex-shrink-0" aria-hidden />}
                <div className="font-medium truncate">{n.title ?? n.type}</div>
                <Badge variant="outline" className="text-[10px] uppercase tracking-wide flex-shrink-0">
                  {n.type}
                </Badge>
              </div>
              {n.body && <div className="text-sm text-muted-foreground mt-1 line-clamp-2">{n.body}</div>}
              <div className="text-xs text-muted-foreground mt-2">
                {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
              </div>
            </div>
          );

          return (
            <Card
              key={n.id}
              className={`p-4 flex items-start gap-3 transition-colors ${n.read_at ? "" : "border-primary/30 bg-primary/5"}`}
            >
              {n.link ? (
                <Link
                  to={n.link}
                  onClick={() => !n.read_at && markRead.mutate(n.id)}
                  className="flex-1 min-w-0"
                >
                  {inner}
                </Link>
              ) : (
                inner
              )}
              <div className="flex flex-col gap-1">
                {!n.read_at && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    aria-label="Mark as read"
                    onClick={() => markRead.mutate(n.id)}
                    disabled={markRead.isPending}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                  aria-label="Delete"
                  onClick={() => remove.mutate(n.id)}
                  disabled={remove.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
