// Admin queue for enterprise_quotes: list, filter by status, set quoted price, and reply.
import { encodeHtmlEntities } from "@/tools/shared/htmlEntityCodec";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Briefcase, Mail } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import PageSkeleton from "@/components/PageSkeleton";
import { supabase } from "@/integrations/supabase/client";

interface Quote {
  id: string;
  company_name: string;
  contact_name: string | null;
  contact_email: string;
  seats: number | null;
  custom_features: string[];
  notes: string | null;
  status: string;
  quoted_price_cents: number | null;
  quoted_at: string | null;
  created_at: string;
}

const STATUSES = ["new", "in_review", "quoted", "won", "lost"];

export default function QuotesAdmin() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("all");
  const [active, setActive] = useState<Quote | null>(null);
  const [price, setPrice] = useState("");
  const [reply, setReply] = useState("");

  const { data: quotes = [], isLoading } = useQuery({
    queryKey: ["quotes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("enterprise_quotes").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Quote[];
    },
  });

  const shown = useMemo(() => (filter === "all" ? quotes : quotes.filter((q) => q.status === filter)), [quotes, filter]);

  const updateMut = useMutation({
    mutationFn: async (input: { id: string; patch: Partial<Quote> }) => {
      const { error } = await supabase.from("enterprise_quotes").update(input.patch).eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["quotes"] }),
  });

  const sendReply = async () => {
    if (!active) return;
    const cents = price ? Math.round(parseFloat(price) * 100) : null;
    try {
      if (reply.trim()) {
        await supabase.functions.invoke("send-email", {
          body: {
            to: active.contact_email,
            subject: `Your DocTools enterprise quote`,
            html: `<p>Hi ${encodeHtmlEntities(active.contact_name ?? "there")},</p><p>${encodeHtmlEntities(reply).replace(/\n/g, "<br/>")}</p>`,
          },
        });
      }
      await updateMut.mutateAsync({
        id: active.id,
        patch: {
          status: "quoted",
          quoted_price_cents: cents,
          quoted_at: new Date().toISOString(),
        },
      });
      toast.success("Quote sent");
      setActive(null); setPrice(""); setReply("");
    } catch (e: any) {
      toast.error(e.message ?? "Failed");
    }
  };

  if (isLoading) return <PageSkeleton />;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-5xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h1 className="font-display text-3xl font-bold flex items-center gap-2">
                  <Briefcase className="h-8 w-8" /> Enterprise quotes
                </h1>
                <p className="text-muted-foreground mt-1">{quotes.length} total, {quotes.filter((q) => q.status === "new").length} new</p>
              </div>
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Requests</CardTitle></CardHeader>
              <CardContent>
                {shown.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">No quotes.</p>
                ) : (
                  <ul className="divide-y">
                    {shown.map((q) => (
                      <li key={q.id} className="py-3 flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium truncate">{q.company_name}</span>
                            <Badge variant={q.status === "new" ? "default" : "outline"}>{q.status}</Badge>
                            {q.seats && <Badge variant="secondary">{q.seats} seats</Badge>}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {q.contact_name ? `${q.contact_name} | ` : ""}{q.contact_email} | {formatDistanceToNow(new Date(q.created_at), { addSuffix: true })}
                          </div>
                          {q.custom_features?.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {q.custom_features.map((f) => <Badge key={f} variant="outline" className="text-[10px]">{f}</Badge>)}
                            </div>
                          )}
                        </div>
                        <Select value={q.status} onValueChange={(v) => updateMut.mutate({ id: q.id, patch: { status: v } })}>
                          <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setActive(q)}>
                          <Mail className="h-3.5 w-3.5" /> Reply
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
      <Footer />

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Reply to {active?.company_name}</DialogTitle></DialogHeader>
          {active && (
            <div className="space-y-3">
              {active.notes && (
                <div className="rounded-md bg-muted p-3 text-sm">
                  <div className="text-xs font-medium text-muted-foreground mb-1">Their notes</div>
                  {active.notes}
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="q-price">Quoted price (USD, optional)</Label>
                <Input id="q-price" type="number" min={0} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="q-reply">Message to send</Label>
                <Textarea id="q-reply" rows={6} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Hi, thanks for your interest..." />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setActive(null)}>Cancel</Button>
            <Button onClick={sendReply} disabled={updateMut.isPending}>Send &amp; mark quoted</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
