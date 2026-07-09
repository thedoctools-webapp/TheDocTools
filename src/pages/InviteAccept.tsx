// Invite accept page: reads token, requires sign-in with matching email, calls RPC.
import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

interface InviteRow {
  invited_email: string | null;
  role: string;
  workspace_id: string;
}

export default function InviteAccept() {
  const { token } = useParams<{ token: string }>();
  const { user } = useAuth();
  const nav = useNavigate();
  const [invite, setInvite] = useState<InviteRow | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "invalid" | "accepting" | "done" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    (async () => {
      const { data, error } = await supabase
        .from("workspace_members")
        .select("invited_email, role, workspace_id")
        .eq("invite_token", token)
        .eq("status", "pending")
        .maybeSingle();
      if (error || !data) {
        setStatus("invalid");
        return;
      }
      setInvite(data as InviteRow);
      setStatus("ready");
    })();
  }, [token]);

  const accept = async () => {
    if (!token) return;
    setStatus("accepting");
    const { error } = await supabase.rpc("accept_workspace_invite" as never, { _token: token });
    if (error) {
      setError(error.message);
      setStatus("error");
      return;
    }
    setStatus("done");
    setTimeout(() => nav("/dashboard/team"), 1500);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 flex items-center justify-center p-6">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Workspace invitation</CardTitle>
            <CardDescription>
              {status === "loading" && "Loading invite..."}
              {status === "invalid" && "This invite is invalid or has expired."}
              {status === "ready" && invite && `You've been invited as ${invite.role}.`}
              {status === "accepting" && "Joining workspace..."}
              {status === "done" && "You've joined the workspace."}
              {status === "error" && (error ?? "Failed to accept invite.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {status === "loading" && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
            {status === "invalid" && <XCircle className="h-8 w-8 text-destructive" />}
            {status === "done" && <CheckCircle2 className="h-8 w-8 text-primary" />}

            {status === "ready" && invite && (
              <>
                <p className="text-sm text-muted-foreground">
                  Sent to <strong>{invite.invited_email}</strong>
                </p>
                {!user ? (
                  <>
                    <p className="text-sm">Sign in with this email to accept.</p>
                    <Button asChild className="w-full">
                      <Link to={`/auth?redirect=/invite/${token}`}>Sign in to accept</Link>
                    </Button>
                  </>
                ) : user.email?.toLowerCase() !== invite.invited_email?.toLowerCase() ? (
                  <p className="text-sm text-destructive">
                    You're signed in as {user.email}. Sign in as {invite.invited_email} to accept.
                  </p>
                ) : (
                  <Button className="w-full" onClick={accept}>Accept invitation</Button>
                )}
              </>
            )}

            {status === "error" && (
              <Button variant="outline" onClick={() => setStatus("ready")}>Try again</Button>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
