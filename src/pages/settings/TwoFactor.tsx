import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ShieldCheck, ShieldAlert, Loader2 } from "lucide-react";
import Header from "@/components/Header";
import { RecoveryCodes, TrustedDevices } from "@/components/settings/MfaExtras";
import { useAuth } from "@/contexts/AuthContext";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Factor = { id: string; status: string; friendly_name?: string | null };

/**
 * Two-factor setup and step-up verification. Admin pages require an AAL2
 * session, so this screen both enrols a TOTP factor and lets an already
 * enrolled admin raise the current session to AAL2 before continuing.
 */
const TwoFactor = () => {
  const navigate = useNavigate();
  const userId = useAuth().user?.id;
  const [params] = useSearchParams();
  const next = params.get("next") || "/admin";

  const [loading, setLoading] = useState(true);
  const [factors, setFactors] = useState<Factor[]>([]);
  const [level, setLevel] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    // Sequential: two concurrent auth calls fight over the session lock.
    const { data: list } = await supabase.auth.mfa.listFactors();
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const verified = (list?.totp ?? []) as Factor[];
    setFactors(verified);
    setLevel(aal?.currentLevel ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const startEnrol = async () => {
    setBusy(true);
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
    setBusy(false);
    if (error || !data) {
      toast.error("Could not start setup", { description: error?.message });
      return;
    }
    setFactorId(data.id);
    setQr(data.totp.qr_code);
    setSecret(data.totp.secret);
  };

  const verify = async () => {
    const id = factorId ?? factors[0]?.id;
    if (!id) return;
    setBusy(true);
    const { data: challenge, error: cErr } = await supabase.auth.mfa.challenge({ factorId: id });
    if (cErr || !challenge) {
      setBusy(false);
      toast.error("Could not verify", { description: cErr?.message });
      return;
    }
    const { error } = await supabase.auth.mfa.verify({
      factorId: id,
      challengeId: challenge.id,
      code: code.trim(),
    });
    setBusy(false);
    if (error) {
      toast.error("That code did not match", { description: "Check the six digits and try again." });
      return;
    }
    toast.success("Two-factor confirmed");
    setCode("");
    setQr(null);
    setSecret(null);
    await refresh();
    navigate(next, { replace: true });
  };

  const enrolled = factors.some((f) => f.status === "verified");

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title="Two-factor authentication | DocTools" description="Set up two-factor authentication for your DocTools account." noindex />
      <Header />
      <main id="main" className="container max-w-2xl flex-1 py-10">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          Two-factor authentication
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Admin pages need a second factor every time you sign in. Scan the code with an
          authenticator app, then enter the six digits it shows.
        </p>

        <div className="steel-bay mt-6 rounded-2xl p-5 sm:p-6">
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking your account
            </p>
          ) : (
            <>
              <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                {enrolled ? (
                  <ShieldCheck className="h-4 w-4 text-primary" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-muted-foreground" />
                )}
                {enrolled
                  ? level === "aal2"
                    ? "Two-factor is on and this session is verified."
                    : "Two-factor is on. Enter a code to verify this session."
                  : "Two-factor is not set up yet."}
              </p>

              {!enrolled && !qr && (
                <Button className="mt-4" onClick={startEnrol} disabled={busy}>
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Start setup
                </Button>
              )}

              {qr && (
                <div className="mt-5 space-y-3">
                  <img src={qr} alt="Two-factor QR code" className="h-44 w-44 rounded-lg bg-white p-2" />
                  {secret && (
                    <p className="text-xs text-muted-foreground">
                      Can't scan? Enter this key manually:{" "}
                      <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">{secret}</code>
                    </p>
                  )}
                </div>
              )}

              {(qr || (enrolled && level !== "aal2")) && (
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <label htmlFor="mfa-code" className="sr-only">
                    Six-digit code
                  </label>
                  <Input
                    id="mfa-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="h-11 w-32 text-center tracking-widest"
                  />
                  <Button onClick={verify} disabled={busy || code.length < 6}>
                    {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Verify
                  </Button>
                </div>
              )}

              {enrolled && level === "aal2" && (
                <Button asChild className="mt-4">
                  <Link to={next}>Continue</Link>
                </Button>
              )}
            </>
          )}
        </div>
        {userId && enrolled && (
          <div className="mt-6 space-y-6">
            <RecoveryCodes userId={userId} />
            <TrustedDevices userId={userId} />
          </div>
        )}
        <p className="mt-6 text-sm text-muted-foreground">
          Lost your authenticator? <Link className="underline" to="/settings/account-recovery">Use a recovery code</Link>.
        </p>
      </main>
      <Footer />
    </div>
  );
};

export default TwoFactor;
