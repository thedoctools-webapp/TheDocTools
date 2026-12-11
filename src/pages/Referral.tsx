// P21 referral page | user's own code, redemption box, referral history.
import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Copy, Users, Coins, Sparkles, Loader2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useMyReferralCode, useMyReferralSignups, useRedeemReferral } from "@/hooks/useReferral";

const CREDITS_PER_REFERRAL = 50;

export default function Referral() {
  const { user } = useAuth();
  const { data: code, isLoading, ensureCode } = useMyReferralCode();
  const { data: signups } = useMyReferralSignups();
  const redeem = useRedeemReferral();
  const [redeemInput, setRedeemInput] = useState("");

  const shareUrl = code ? `${window.location.origin}/?ref=${code.code}` : "";

  const copy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  const handleRedeem = async () => {
    if (!redeemInput.trim()) return;
    const res = await redeem.mutateAsync(redeemInput.trim());
    if (res.ok) {
      toast.success(`+${res.credits} credits granted`);
      setRedeemInput("");
    } else {
      const map: Record<string, string> = {
        invalid_code: "That code does not exist",
        self_referral: "You cannot redeem your own code",
        already_redeemed: "You have already redeemed a referral",
      };
      toast.error(map[res.error ?? ""] ?? "Redemption failed");
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Refer friends | DocTools</title>
        <meta name="description" content={`Invite friends to DocTools and earn ${CREDITS_PER_REFERRAL} AI credits per signup.`} />
      </Helmet>
      <Header />
      <main className="flex-1">
        <section className="border-b bg-gradient-to-b from-muted/40 to-background">
          <div className="container max-w-4xl py-16">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">Referrals</p>
            <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">
              Earn {CREDITS_PER_REFERRAL} AI credits for every friend who joins
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
              Share your code, they get {CREDITS_PER_REFERRAL} credits to try our AI tools, and you get {CREDITS_PER_REFERRAL} credits when they redeem it.
            </p>
          </div>
        </section>

        <section className="container max-w-4xl py-10">
          {!user ? (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">Sign in to get your referral code.</p>
                <Button asChild className="mt-4">
                  <Link to="/login">Sign in</Link>
                </Button>
              </CardContent>
            </Card>
          ) : isLoading ? (
            <Card><CardContent className="p-8 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" /></CardContent></Card>
          ) : !code ? (
            <Card>
              <CardHeader>
                <CardTitle>Get your referral code</CardTitle>
                <CardDescription>You have not created one yet.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={() => ensureCode.mutate()} disabled={ensureCode.isPending}>
                  {ensureCode.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Sparkles className="mr-2 h-4 w-4" /> Generate my code</>}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              <Card className="md:col-span-2">
                <CardHeader>
                  <CardTitle>Your referral link</CardTitle>
                  <CardDescription>Share this link. Your friends' redemption grants you credits automatically.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex gap-2">
                    <Input readOnly value={shareUrl} className="font-mono text-sm" />
                    <Button variant="outline" size="icon" aria-label="Copy link" onClick={() => copy(shareUrl, "Link")}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span>Code:</span>
                    <code className="rounded bg-muted px-2 py-1 font-mono text-foreground">{code.code}</code>
                    <Button variant="ghost" size="sm" onClick={() => copy(code.code, "Code")}>
                      <Copy className="mr-1 h-3 w-3" /> Copy
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <div className="grid gap-4">
                <Card>
                  <CardContent className="flex items-center gap-3 p-5">
                    <Users className="h-8 w-8 text-primary" />
                    <div>
                      <p className="text-2xl font-semibold">{code.uses}</p>
                      <p className="text-xs text-muted-foreground">Friends joined</p>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="flex items-center gap-3 p-5">
                    <Coins className="h-8 w-8 text-primary" />
                    <div>
                      <p className="text-2xl font-semibold">{Number(code.credits_earned).toFixed(0)}</p>
                      <p className="text-xs text-muted-foreground">Credits earned</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {user && (
            <Card className="mt-8">
              <CardHeader>
                <CardTitle>Have a code from a friend?</CardTitle>
                <CardDescription>Enter it to claim your {CREDITS_PER_REFERRAL} welcome credits. One redemption per account.</CardDescription>
              </CardHeader>
              <CardContent className="flex gap-2">
                <Input
                  placeholder="ENTER CODE"
                  value={redeemInput}
                  onChange={(e) => setRedeemInput(e.target.value.toUpperCase())}
                  className="font-mono uppercase"
                />
                <Button onClick={handleRedeem} disabled={redeem.isPending || !redeemInput.trim()}>
                  {redeem.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Redeem"}
                </Button>
              </CardContent>
            </Card>
          )}

          {signups && signups.length > 0 && (
            <Card className="mt-8">
              <CardHeader>
                <CardTitle>Recent referrals</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {signups.map((s) => (
                    <li key={s.id} className="flex items-center justify-between py-3 text-sm">
                      <span className="font-mono text-muted-foreground">User {s.referee_id.slice(0, 8)}</span>
                      <span className="text-muted-foreground">{new Date(s.created_at).toLocaleDateString()}</span>
                      <span className="font-semibold text-primary">+{Number(s.credits_granted).toFixed(0)}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
