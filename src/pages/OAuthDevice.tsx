// Wave AX: RFC 8628 device authorization | user enters the code shown on
// their device (TV/CLI) and approves or denies here.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CheckCircle2, XCircle } from "lucide-react";

export default function OAuthDevice() {
  const [sp] = useSearchParams();
  const [code, setCode] = useState((sp.get("user_code") ?? "").toUpperCase());
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [result, setResult] = useState<{ status: string; app?: any } | null>(null);

  useEffect(() => {
    const c = sp.get("user_code");
    if (c) setCode(c.toUpperCase());
  }, [sp]);

  const submit = async (action: "approve" | "deny") => {
    if (!code) return toast.error("Enter the device code");
    setState("loading");
    const { data, error } = await supabase.functions.invoke("oauth-device-verify", {
      body: { user_code: code, action },
    });
    setState("done");
    if (error) return toast.error(error.message || "Failed to verify");
    if ((data as any)?.error) return toast.error((data as any).error);
    setResult(data as any);
    toast.success(action === "approve" ? "Device approved" : "Device denied");
  };

  return (
    <div className="min-h-dvh bg-background">
      <SEOHead title="Approve Device | DocTools" description="Approve or deny a device sign-in request." />
      <Header />
      <main className="container mx-auto px-4 py-12 max-w-lg">
        <Card>
          <CardHeader>
            <CardTitle>Approve a device</CardTitle>
            <CardDescription>
              Enter the code shown on your device to link it to your DocTools account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {result ? (
              <div className="text-center space-y-3 py-4">
                {result.status === "approved" ? (
                  <CheckCircle2 className="h-12 w-12 text-primary mx-auto" />
                ) : (
                  <XCircle className="h-12 w-12 text-destructive mx-auto" />
                )}
                <p className="font-medium">
                  {result.status === "approved" ? "Device linked" : "Request denied"}
                </p>
                {result.app && (
                  <p className="text-sm text-muted-foreground">
                    {(result.app as any).name}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  You can close this window and return to your device.
                </p>
              </div>
            ) : (
              <>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  maxLength={19}
                  className="uppercase tracking-widest text-center text-lg font-mono"
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button onClick={() => submit("approve")} disabled={state === "loading"} className="flex-1">
                    Approve
                  </Button>
                  <Button
                    onClick={() => submit("deny")}
                    disabled={state === "loading"}
                    variant="outline"
                    className="flex-1"
                  >
                    Deny
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  Only approve if you started this sign-in on another device.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
