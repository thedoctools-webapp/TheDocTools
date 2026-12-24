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
import { downloadJson, readAllRows } from "@/lib/accountExport";
import { hasPasswordSignIn, verifyCurrentPassword } from "@/lib/security/currentPassword";

const Account = () => {
  const { user, signOut } = useAuth();
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const needsCurrentPassword = hasPasswordSignIn(user);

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
    if (needsCurrentPassword && !currentPassword) {
      toast.error("Enter your current password first");
      return;
    }
    setSavingPassword(true);
    try {
      if (needsCurrentPassword) {
        const ok = await verifyCurrentPassword(user!.email ?? "", currentPassword);
        if (!ok) {
          toast.error("Current password is not correct");
          return;
        }
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) toast.error(error.message);
      else {
        setPassword("");
        setCurrentPassword("");
        toast.success("Password updated");
      }
    } finally {
      setSavingPassword(false);
    }
  };

  /** Downloads the export and reports whether the file was complete. */
  const exportData = async (): Promise<boolean> => {
    const uid = user!.id;
    try {
      const [favorites, recent_activity, canvas_sessions] = await Promise.all([
        readAllRows("favorites", (from, to) =>
          supabase.from("favorites").select("*").eq("user_id", uid).order("tool_slug").range(from, to),
        ),
        readAllRows("recent_activity", (from, to) =>
          supabase.from("recent_activity").select("*").eq("user_id", uid).order("id").range(from, to),
        ),
        readAllRows("canvas_sessions", (from, to) =>
          supabase.from("canvas_sessions").select("*").eq("user_id", uid).order("id").range(from, to),
        ),
      ]);
      downloadJson("doctools-account-export.json", {
        account: { email: user?.email, full_name: profile?.full_name, created_at: profile?.created_at },
        favorites,
        recent_activity,
        canvas_sessions,
        note: "DocTools never stores your files. This export contains account data only.",
      });
      return true;
    } catch {
      toast.error("Could not read all of your data", {
        description: "No file was downloaded, so you do not get an incomplete copy. Please try again.",
      });
      return false;
    }
  };

  const requestDeletion = async () => {
    if (!(await exportData())) return;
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
            {needsCurrentPassword && (
              <div>
                <Label htmlFor="current-password">Current password</Label>
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
            )}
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
            <Button onClick={changePassword} disabled={savingPassword}>
              {savingPassword ? "Checking..." : "Update password"}
            </Button>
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
