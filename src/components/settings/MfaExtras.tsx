// Recovery codes and trusted-device management for two-factor accounts.
import { useCallback, useEffect, useState } from "react";
import { Loader2, KeyRound, Laptop, Trash2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const DEVICE_KEY = "dt_device_id";
const DEVICE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export async function sha256Hex(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  const raw = Array.from(bytes)
    .map((b) => b.toString(36).padStart(2, "0"))
    .join("")
    .toUpperCase()
    .slice(0, 10);
  return `${raw.slice(0, 5)}-${raw.slice(5, 10)}`;
}

/** Local id for this browser, used to recognise a trusted device. */
export function getDeviceId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export const RecoveryCodes = ({ userId }: { userId: string }) => {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const { count } = await supabase
      .from("mfa_recovery_codes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("used_at", null);
    setRemaining(count ?? 0);
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const [otp, setOtp] = useState("");

  const generate = async () => {
    if (!/^\d{6}$/.test(otp)) {
      toast.error("Enter the 6-digit code from your authenticator app first.");
      return;
    }
    setBusy(true);
    const { data: f } = await supabase.auth.mfa.listFactors();
    const factor = f?.totp?.find((x) => x.status === "verified");
    if (!factor) {
      setBusy(false);
      toast.error("Turn on two-factor before creating recovery codes.");
      return;
    }
    const { error: vErr } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: otp });
    if (vErr) {
      setBusy(false);
      toast.error("That code did not match. Try the newest one.");
      return;
    }
    setOtp("");
    const fresh = Array.from({ length: 10 }, randomCode);
    const hashes = await Promise.all(fresh.map((c) => sha256Hex(c)));
    await supabase.from("mfa_recovery_codes").delete().eq("user_id", userId);
    const { error } = await supabase
      .from("mfa_recovery_codes")
      .insert(hashes.map((code_hash) => ({ user_id: userId, code_hash })));
    setBusy(false);
    if (error) {
      toast.error("Could not create recovery codes", { description: error.message });
      return;
    }
    setCodes(fresh);
    await refresh();
    toast.success("New recovery codes ready", { description: "Save them now, they are shown once." });
  };

  const download = () => {
    if (!codes) return;
    const blob = new Blob([`DocTools recovery codes\n\n${codes.join("\n")}\n`], {
      type: "text/plain",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "doctools-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="steel-bay mt-6 rounded-2xl p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
        <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" /> Recovery codes
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        One-time codes that get you back in if you lose your authenticator app. Each code works
        once. {remaining === null ? "" : `${remaining} unused right now.`}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label htmlFor="recovery-otp" className="sr-only">6-digit code from your authenticator app</label>
        <Input
          id="recovery-otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
          placeholder="6-digit code"
          className="h-10 w-36 font-mono"
        />
        <Button onClick={generate} disabled={busy}>
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {remaining ? "Replace codes" : "Create codes"}
        </Button>
        {codes && (
          <Button variant="outline" onClick={download}>
            <Download className="mr-2 h-4 w-4" /> Download
          </Button>
        )}
      </div>
      {codes && (
        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {codes.map((c) => (
            <li key={c} className="rounded-lg border bg-card px-3 py-2 text-center font-mono text-sm">
              {c}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

type Device = {
  id: string;
  label: string | null;
  user_agent: string | null;
  last_seen_at: string;
  device_hash: string;
};

export const TrustedDevices = ({ userId }: { userId: string }) => {
  const [devices, setDevices] = useState<Device[]>([]);
  const [thisHash, setThisHash] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from("trusted_devices")
      .select("id, label, user_agent, last_seen_at, device_hash")
      .eq("user_id", userId)
      .order("last_seen_at", { ascending: false });
    const cutoff = Date.now() - DEVICE_TTL_MS;
    const all = (data ?? []) as Device[];
    const expired = all.filter((d) => new Date(d.last_seen_at).getTime() < cutoff);
    if (expired.length) {
      await supabase.from("trusted_devices").delete().in("id", expired.map((d) => d.id));
    }
    setDevices(all.filter((d) => new Date(d.last_seen_at).getTime() >= cutoff));
  }, [userId]);

  useEffect(() => {
    void sha256Hex(getDeviceId()).then(setThisHash);
    void refresh();
  }, [refresh]);

  const trustThis = async () => {
    if (!thisHash) return;
    setBusy(true);
    const { error } = await supabase.from("trusted_devices").upsert(
      {
        user_id: userId,
        device_hash: thisHash,
        label: label.trim() || "This browser",
        user_agent: navigator.userAgent.slice(0, 200),
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: "user_id,device_hash" },
    );
    setBusy(false);
    if (error) {
      toast.error("Could not save this device", { description: error.message });
      return;
    }
    setLabel("");
    await refresh();
    toast.success("Device saved");
  };

  const forget = async (id: string) => {
    const { error } = await supabase.from("trusted_devices").delete().eq("id", id);
    if (error) {
      toast.error("Could not remove that device", { description: error.message });
      return;
    }
    await refresh();
  };

  const signOutEverywhere = async () => {
    if (!window.confirm("Sign out on every device, including this one?")) return;
    await supabase.from("trusted_devices").delete().eq("user_id", userId);
    await supabase.auth.signOut({ scope: "global" });
    window.location.assign("/login");
  };

  const trusted = thisHash ? devices.some((d) => d.device_hash === thisHash) : false;

  return (
    <section className="steel-bay mt-6 rounded-2xl p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
        <Laptop className="h-4 w-4 text-primary" aria-hidden="true" /> Trusted devices
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Devices you recognise. Remove anything you no longer use, and anything you do not
        recognise at all. Saved devices are forgotten after 30 days without use.
      </p>
      <Button variant="outline" className="mt-3 min-h-[44px]" onClick={signOutEverywhere}>
        Sign out everywhere
      </Button>

      {!trusted && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label htmlFor="device-label" className="sr-only">
            Name for this device
          </label>
          <Input
            id="device-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Work laptop"
            className="h-10 max-w-xs"
          />
          <Button onClick={trustThis} disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Trust this device
          </Button>
        </div>
      )}

      {devices.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No devices saved yet.</p>
      ) : (
        <ul className="mt-4 divide-y">
          {devices.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {d.label || "Unnamed device"}
                  {thisHash === d.device_hash ? " (this one)" : ""}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  Last seen {new Date(d.last_seen_at).toLocaleString()}
                  {d.user_agent ? ` | ${d.user_agent.slice(0, 60)}` : ""}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Remove ${d.label || "device"}`}
                onClick={() => forget(d.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
