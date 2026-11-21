// Wave 5: AI assistant page powered by Lovable AI Gateway.
import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Send, Sparkles, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-chat`;

export default function Assistant() {
  const { session, loading: authLoading } = useAuth();
  const [input, setInput] = useState("");
  const [transport, setTransport] = useState<DefaultChatTransport<any> | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const token = session?.access_token;
    if (!token) {
      setTransport(null);
      return;
    }
    setTransport(
      new DefaultChatTransport({
        api: CHAT_URL,
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
  }, [session?.access_token]);

  const { messages, sendMessage, status, error } = useChat({
    id: "assistant",
    transport: transport ?? new DefaultChatTransport({ api: CHAT_URL }),
    onError: (e) => toast.error(e.message || "AI request failed"),
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const busy = status === "submitted" || status === "streaming";

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy || !transport || !session) return;
    setInput("");
    await sendMessage({ text });
  };

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <SEOHead
        title="AI Assistant | DocTools"
        description="Chat with the DocTools assistant to find the right tool for your document task."
      />
      <Header />
      <main className="container mx-auto px-4 py-6 flex-1 flex flex-col max-w-3xl w-full">
        <div className="mb-4">
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-primary" /> AI Assistant
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Ask about any DocTools workflow | responses cost 1 credit each.
          </p>
        </div>

        {!authLoading && !session && (
          <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Sign in to use the AI assistant.</p>
            <Button asChild><Link to="/login">Sign in</Link></Button>
          </Card>
        )}

        <Card className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center text-muted-foreground text-sm py-12">
                Try: "How do I split a 200-page PDF into chapters?"
              </div>
            )}
            {messages.map((m) => {
              const text = m.parts
                .map((p) => (p.type === "text" ? p.text : ""))
                .join("");
              const isUser = m.role === "user";
              return (
                <div key={m.id} className={cn("flex gap-3", isUser && "flex-row-reverse")}>
                  <div
                    className={cn(
                      "h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0",
                      isUser ? "bg-primary text-primary-foreground" : "bg-muted",
                    )}
                  >
                    {isUser ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                  </div>
                  <div
                    className={cn(
                      "rounded-lg px-4 py-2 max-w-[80%] whitespace-pre-wrap text-sm",
                      isUser ? "bg-primary text-primary-foreground" : "bg-muted",
                    )}
                  >
                    {text || <span className="opacity-60">...</span>}
                  </div>
                </div>
              );
            })}
            {error && (
              <div className="text-sm text-destructive">Error: {error.message}</div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={onSubmit} className="border-t border-border p-3 flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about a document workflow..."
              disabled={authLoading || busy || !session || !transport}
            />
            <Button type="submit" disabled={authLoading || busy || !session || !input.trim() || !transport}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
