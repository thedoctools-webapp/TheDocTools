// Ticket detail sheet: conversation, reply or internal note, status change,
// and an AI-drafted reply the agent can edit before sending.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkles } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import { aiGatewayGenerate } from "@/lib/ai/gateway";
import { toast } from "sonner";

export type TicketSummary = {
  id: string;
  subject: string | null;
  status_slug: string | null;
  requester_email: string | null;
  created_at: string;
};

type Message = { id: string; author_type: string; visibility: string; body: string; ai_generated: boolean; created_at: string };

const STATUSES = ["open", "pending", "waiting_customer", "waiting_internal", "resolved", "closed"];
const label = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const TicketDetail = ({ ticket, onClose }: { ticket: TicketSummary | null; onClose: () => void }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [aiUsed, setAiUsed] = useState(false);

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["ticket-messages", ticket?.id],
    enabled: !!ticket,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cs_ticket_messages")
        .select("id, author_type, visibility, body, ai_generated, created_at")
        .eq("ticket_id", ticket!.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as Message[];
    },
  });

  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("cs_ticket_messages").insert({
        ticket_id: ticket!.id,
        author_id: user?.id,
        author_type: "agent",
        visibility: internal ? "internal" : "public",
        channel: "portal",
        body: body.trim(),
        ai_generated: aiUsed,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setBody(""); setAiUsed(false);
      qc.invalidateQueries({ queryKey: ["ticket-messages", ticket?.id] });
      toast.success(internal ? "Note saved" : "Reply sent");
    },
    onError: (e: Error) => toast.error("Could not send", { description: e.message }),
  });

  const setStatus = useMutation({
    mutationFn: async (status: string) => {
      const patch: Database["public"]["Tables"]["cs_tickets"]["Update"] = { status_slug: status };
      if (status === "resolved") patch.resolved_at = new Date().toISOString();
      const { error } = await supabase.from("cs_tickets").update(patch).eq("id", ticket!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dash-support-tickets"] });
      toast.success("Status updated");
    },
    onError: (e: Error) => toast.error("Could not change status", { description: e.message }),
  });

  const draft = async () => {
    if (!ticket) return;
    setDrafting(true);
    try {
      const convo = messages
        .filter((m) => m.visibility === "public")
        .slice(-10)
        .map((m) => `${m.author_type}: ${m.body.slice(0, 800)}`)
        .join("\n");
      const res = await aiGatewayGenerate({
        metadata: { feature: "support_reply_draft" },
        system:
          "You are a friendly support agent for DocTools, a privacy-first online file tools site where files are processed in the browser and never uploaded. Write a short, clear reply to the customer (under 120 words). Plain text, no markdown, no em dashes.",
        prompt: `Subject: ${ticket.subject ?? "(none)"}\nConversation:\n${convo || "(no messages yet)"}\n\nWrite the next agent reply.`,
      });
      setBody((res.text ?? "").trim()); setAiUsed(true); setInternal(false);
    } catch (e) {
      toast.error("Could not draft a reply", { description: e instanceof Error ? e.message : String(e) });
    } finally {
      setDrafting(false);
    }
  };

  return (
    <Sheet open={!!ticket} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-4 sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="pr-6">{ticket?.subject || "Untitled ticket"}</SheetTitle>
          <SheetDescription>{ticket?.requester_email || "No email on file"}</SheetDescription>
        </SheetHeader>

        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Status</span>
          <select
            className="min-h-[44px] flex-1 rounded-md border bg-background px-2"
            value={ticket?.status_slug ?? "open"}
            onChange={(e) => setStatus.mutate(e.target.value)}
          >
            {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </label>

        <div className="flex-1 space-y-3 overflow-y-auto rounded-lg border bg-background p-3" aria-label="Conversation">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading conversation...</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">No messages yet.</p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`rounded-lg border p-3 text-sm ${m.visibility === "internal" ? "bg-muted" : "bg-card"}`}>
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{label(m.author_type)}</span>
                  {m.visibility === "internal" && <Badge variant="outline">Internal note</Badge>}
                  {m.ai_generated && <Badge variant="outline">AI draft</Badge>}
                  <span>{new Date(m.created_at).toLocaleString()}</span>
                </div>
                <p className="whitespace-pre-wrap text-foreground">{m.body}</p>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="ticket-reply" className="sr-only">Reply</label>
          <Textarea id="ticket-reply" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder={internal ? "Internal note, only staff can see this" : "Write a reply to the customer"} />
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-h-[44px] items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Internal note
            </label>
            <Button variant="outline" className="min-h-[44px]" onClick={draft} disabled={drafting}>
              {drafting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />} Draft with AI
            </Button>
            <Button className="ml-auto min-h-[44px]" disabled={!body.trim() || send.isPending} onClick={() => send.mutate()}>
              {internal ? "Save note" : "Send reply"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default TicketDetail;
