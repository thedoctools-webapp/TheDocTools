// Phase 7 | Account settings: profile, password, two-factor, GDPR export and
// account deletion request.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeading, Panel } from "./dashUi";

const Account = () => {
  const { user, signOut } = useAuth();
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");

  const { data: profile } = useQuery({
    queryKey: ["dash-profile", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, email, created_at")
        .eq("id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user?.id,
  });

  useEffect(() => {
    if (profile?.full_name) setFullName(profile.full_name);
  }, [profile?.full_name]);

  const saveProfile = async () => {
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", user!.id);
    if (error) toast.error("Could not save your name");
    else toast.success("Profile saved");
  };

  const changePassword = async () => {
    if (password.length < 8) {
      toast.error("Use at least 8 characters");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) toast.error(error.message);
    else {
      setPassword("");
      toast.success("Password updated");
    }
  };

  const exportData = async () => {
    const [favs, recent, sessions] = await Promise.all([
      supabase.from("favorites").select("*").eq("user_id", user!.id),
      supabase.from("recent_activity").select("*").eq("user_id", user!.id),
      supabase.from("canvas_sessions").select("*").eq("user_id", user!.id),
    ]);
    const blob = new Blob(
      [
        JSON.stringify(
          {
            account: { email: user?.email, full_name: profile?.full_name, created_at: profile?.created_at },
            favorites: favs.data ?? [],
            recent_activity: recent.data ?? [],
            canvas_sessions: sessions.data ?? [],
            note: "DocTools never stores your files. This export contains account data only.",
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "doctools-account-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const requestDeletion = async () => {
    await exportData();
    const { error } = await supabase.from("dsr_requests").insert({
      subject_email: user!.email ?? "",
      subject_user_id: user!.id,
      kind: "erasure",
      status: "received",
      notes: "Requested from account settings",
    });
    if (error) {
      toast.error("Could not submit the request", { description: error.message });
      return;
    }
    toast.success("Deletion requested", {
      description: "Your data export has downloaded. We will confirm by email.",
    });
    await signOut();
  };

  return (
    <>
      <PageHeading title="Account settings" description={user?.email ?? undefined} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Profile">
          <div className="space-y-3">
            <div>
              <Label htmlFor="full-name">Full name</Label>
              <Input id="full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <Button onClick={saveProfile}>Save profile</Button>
          </div>
        </Panel>

        <Panel title="Password">
          <div className="space-y-3">
            <div>
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button onClick={changePassword}>Update password</Button>
          </div>
        </Panel>

        <Panel title="Two-factor">
          <p className="text-sm text-muted-foreground">
            Staff areas require a second factor. You can enrol or check your status any time.
          </p>
          <Button asChild className="mt-4" variant="outline">
            <Link to="/settings/two-factor">Manage two-factor</Link>
          </Button>
        </Panel>

        <Panel title="Your data">
          <p className="text-sm text-muted-foreground">
            Download everything we hold about your account, or ask us to delete it.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportData}>
              Download my data
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive">Delete my account</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                  <AlertDialogDescription>
                    We will download your data export first, then submit a deletion request and sign
                    you out. This cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={requestDeletion}>Delete account</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </Panel>
      </div>
    </>
  );
};

export default Account;
