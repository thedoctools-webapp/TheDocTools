// Wave 4: Notification settings page.
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  useNotificationPrefs,
  useUpdatePref,
  useDigestSchedule,
  useUpdateDigest,
  type Category,
  type Channel,
} from "@/hooks/useNotificationPrefs";

const LABELS: Record<Category, { title: string; desc: string; locked?: boolean }> = {
  transactional: { title: "Transactional", desc: "Receipts, password resets, security alerts.", locked: true },
  security: { title: "Security", desc: "Sign-in alerts and account activity.", locked: true },
  product: { title: "Product updates", desc: "New features and important changes." },
  marketing: { title: "Marketing", desc: "Occasional offers and news." },
  digest: { title: "Digest", desc: "Periodic summary of your activity." },
};

export default function NotificationSettings() {
  const prefs = useNotificationPrefs();
  const digest = useDigestSchedule();
  const updatePref = useUpdatePref();
  const updateDigest = useUpdateDigest();

  const emailPrefs = prefs.data?.filter((p) => p.channel === "email") ?? [];
  const inappPrefs = prefs.data?.filter((p) => p.channel === "inapp") ?? [];

  const onToggle = async (channel: Channel, category: Category, enabled: boolean) => {
    try {
      await updatePref.mutateAsync({ channel, category, enabled });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Update failed");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead title="Notification settings | DocTools" description="Choose which emails and in-app notifications you receive." />
      <Header />
      <main className="container mx-auto px-4 py-10 max-w-3xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="text-muted-foreground mt-2">Control which messages you receive.</p>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Email</CardTitle>
            <CardDescription>Delivered to your account email address.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {prefs.isLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              emailPrefs.map((p) => {
                const meta = LABELS[p.category];
                return (
                  <div key={`${p.channel}-${p.category}`} className="flex items-start justify-between gap-4 py-2">
                    <div className="min-w-0">
                      <Label className="font-medium">{meta.title}</Label>
                      <p className="text-sm text-muted-foreground">{meta.desc}</p>
                    </div>
                    <Switch
                      checked={p.enabled}
                      disabled={meta.locked || updatePref.isPending}
                      onCheckedChange={(v) => onToggle(p.channel, p.category, v)}
                    />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Digest frequency</CardTitle>
            <CardDescription>How often to send your activity digest.</CardDescription>
          </CardHeader>
          <CardContent>
            {digest.isLoading ? (
              <Skeleton className="h-10 w-48" />
            ) : (
              <Select
                value={digest.data?.frequency ?? "weekly"}
                onValueChange={(v) =>
                  updateDigest.mutate(v as "daily" | "weekly" | "monthly" | "off", {
                    onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
                  })
                }
              >
                <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="off">Off</SelectItem>
                </SelectContent>
              </Select>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>In-app</CardTitle>
            <CardDescription>Shown in your notification bell.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {inappPrefs.map((p) => {
              const meta = LABELS[p.category];
              return (
                <div key={`${p.channel}-${p.category}`} className="flex items-start justify-between gap-4 py-2">
                  <div className="min-w-0">
                    <Label className="font-medium">{meta.title}</Label>
                    <p className="text-sm text-muted-foreground">{meta.desc}</p>
                  </div>
                  <Switch
                    checked={p.enabled}
                    disabled={meta.locked || updatePref.isPending}
                    onCheckedChange={(v) => onToggle(p.channel, p.category, v)}
                  />
                </div>
              );
            })}
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
