import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { formatDistanceToNow } from "date-fns";
import { Bell, CheckCheck, Trash2, ExternalLink, Settings } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllRead,
  useDeleteNotification,
  useUnreadCount,
} from "@/hooks/useNotifications";

export default function Notifications() {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const { data: items, isLoading } = useNotifications(filter);
  const { data: unread = 0 } = useUnreadCount();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllRead();
  const del = useDeleteNotification();
  const { user } = useAuth();
  const qc = useQueryClient();

  // Realtime: refresh queries and toast on new inbound notifications
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          const n = payload.new as { title?: string };
          if (n?.title) toast(n.title, { description: "New notification" });
          qc.invalidateQueries({ queryKey: ["notifications"] });
          qc.invalidateQueries({ queryKey: ["notifications-unread-count"] });
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => {
          qc.invalidateQueries({ queryKey: ["notifications"] });
          qc.invalidateQueries({ queryKey: ["notifications-unread-count"] });
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id, qc]);

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Helmet>
        <title>Notifications | DocTools</title>
        <meta name="description" content="Your DocTools notifications inbox: activity, updates, and alerts." />
      </Helmet>

      <div className="mb-6 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Bell className="h-6 w-6 text-primary" aria-hidden="true" />
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
            <p className="text-sm text-muted-foreground">
              {unread > 0 ? `${unread} unread` : "You are all caught up"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/settings/notifications">
              <Settings className="h-4 w-4 mr-2" aria-hidden="true" /> Preferences
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAll.mutate()}
            disabled={unread === 0 || markAll.isPending}
          >
            <CheckCheck className="h-4 w-4 mr-2" aria-hidden="true" />
            Mark all read
          </Button>
        </div>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as "all" | "unread")} className="mb-4">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">
            Unread {unread > 0 && <Badge variant="secondary" className="ml-2">{unread}</Badge>}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Inbox</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : !items || items.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              <Bell className="h-8 w-8 mx-auto mb-2 opacity-40" aria-hidden="true" />
              No notifications {filter === "unread" ? "unread" : "yet"}.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((n) => {
                const isUnread = !n.read_at;
                return (
                  <li
                    key={n.id}
                    className={`p-4 flex items-start gap-3 ${isUnread ? "bg-muted/30" : ""}`}
                  >
                    <div className={`h-2 w-2 mt-2 rounded-full flex-shrink-0 ${isUnread ? "bg-primary" : "bg-transparent"}`} aria-hidden="true" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium truncate">{n.title}</span>
                        <Badge variant="outline" className="text-xs">{n.type}</Badge>
                      </div>
                      {n.body && (
                        <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{n.body}</p>
                      )}
                      <div className="text-xs text-muted-foreground mt-1">
                        {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                      </div>
                      {n.link && (
                        <Button asChild variant="link" size="sm" className="px-0 h-auto mt-1">
                          <Link to={n.link}>
                            Open <ExternalLink className="h-3 w-3 ml-1" aria-hidden="true" />
                          </Link>
                        </Button>
                      )}
                    </div>
                    <div className="flex flex-col gap-1">
                      {isUnread && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => markRead.mutate(n.id)}
                          disabled={markRead.isPending}
                          aria-label="Mark as read"
                        >
                          <CheckCheck className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => del.mutate(n.id)}
                        disabled={del.isPending}
                        aria-label="Delete notification"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
