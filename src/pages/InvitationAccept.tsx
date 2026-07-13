import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export default function InvitationAccept() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "need_auth" | "ready" | "accepting" | "done" | "error">("checking");
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    const check = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setState("need_auth");
        return;
      }
      setState("ready");
    };
    check();
  }, []);

  const accept = async () => {
    if (!token) return;
    setState("accepting");
    try {
      const { data, error } = await supabase.functions.invoke("invitation-accept", { body: { token } });
      if (error) throw error;
      if ((data as { type?: string })?.type) throw new Error((data as { detail?: string }).detail ?? "failed");
      setState("done");
      toast({ title: "Invitation accepted" });
      setTimeout(() => navigate(`/admin/directory/orgs/${(data as { org_id: string }).org_id}`), 800);
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Accept invitation</CardTitle>
          <CardDescription>You have been invited to join an organization on DocTools.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {state === "checking" && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
          {state === "need_auth" && (
            <>
              <p className="text-sm text-muted-foreground">Sign in with the email that received the invite, then return here.</p>
              <Button onClick={() => navigate(`/auth?next=${encodeURIComponent(window.location.pathname)}`)}>Sign in</Button>
            </>
          )}
          {state === "ready" && <Button onClick={accept}>Accept invitation</Button>}
          {state === "accepting" && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
          {state === "done" && <p className="text-sm">Redirecting...</p>}
          {state === "error" && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{message}</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
