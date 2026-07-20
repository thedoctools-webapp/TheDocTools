// Wave BO | Admin UI for SIEM push connectors (Splunk HEC, Datadog, Elastic).
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Send, Trash2, Play } from "lucide-react";

type Kind = "splunk_hec" | "datadog" | "elastic";
type Row = {
  id: string;
  name: string;
  kind: Kind;
  endpoint_url: string;
  index_or_source: string | null;
  active: boolean;
  last_pushed_at: string | null;
  last_error: string | null;
  last_batch_size: number | null;
};

const KIND_LABEL: Record<Kind, string> = {
  splunk_hec: "Splunk HEC",
  datadog: "Datadog Logs",
  elastic: "Elastic Bulk",
};

const HINT: Record<Kind, string> = {
  splunk_hec: "https://splunk.example.com:8088/services/collector/event",
  datadog: "https://http-intake.logs.datadoghq.com/api/v2/logs",
  elastic: "https://elastic.example.com/_bulk",
};

export function PushConnectorsCard() {
  const [rows, setRows] = useState<Row[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("splunk_hec");
  const [endpoint, setEndpoint] = useState("");
  const [token, setToken] = useState("");
  const [indexOrSource, setIndexOrSource] = useState("");
  const [running, setRunning] = useState(false);

  async function load() {
    const { data } = await supabase
      .from("siem_push_connectors")
      .select("id,name,kind,endpoint_url,index_or_source,active,last_pushed_at,last_error,last_batch_size")
      .order("created_at", { ascending: false });
    setRows((data as Row[]) ?? []);
  }
  useEffect(() => {
    load();
  }, []);

  async function create() {
    if (!name.trim() || !endpoint.trim() || !token.trim()) {
      toast.error("Name, endpoint, and token are required");
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("siem_push_connectors").insert({
      name: name.trim(),
      kind,
      endpoint_url: endpoint.trim(),
      auth_token_encrypted: token.trim(),
      index_or_source: indexOrSource.trim() || null,
      created_by: user?.id,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setName("");
    setEndpoint("");
    setToken("");
    setIndexOrSource("");
    toast.success("Connector created");
    load();
  }

  async function toggle(id: string, active: boolean) {
    const { error } = await supabase
      .from("siem_push_connectors")
      .update({ active })
      .eq("id", id);
    if (error) toast.error(error.message);
    else load();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("siem_push_connectors").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Deleted");
      load();
    }
  }

  async function runNow() {
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("siem-push", { body: {} });
      if (error) throw error;
      toast.success(`Push complete (${(data as any)?.report?.length ?? 0} connectors)`);
      load();
    } catch (e: any) {
      toast.error(e.message ?? "Push failed");
    } finally {
      setRunning(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Send className="h-4 w-4" />
              SIEM push connectors
            </CardTitle>
            <CardDescription>
              Forward audit logs to Splunk HEC, Datadog Logs, or Elastic. Runs every 5 minutes.
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={runNow} disabled={running}>
            <Play className="mr-2 h-3 w-3" />
            {running ? "Pushing..." : "Run now"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-3 md:grid-cols-5">
          <div>
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="splunk-prod" />
          </div>
          <div>
            <Label>Kind</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as Kind)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="splunk_hec">Splunk HEC</SelectItem>
                <SelectItem value="datadog">Datadog Logs</SelectItem>
                <SelectItem value="elastic">Elastic Bulk</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="md:col-span-2">
            <Label>Endpoint URL</Label>
            <Input
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              placeholder={HINT[kind]}
            />
          </div>
          <div>
            <Label>{kind === "elastic" ? "Index" : "Source"}</Label>
            <Input
              value={indexOrSource}
              onChange={(e) => setIndexOrSource(e.target.value)}
              placeholder={kind === "elastic" ? "doctools-audit" : "doctools"}
            />
          </div>
          <div className="md:col-span-4">
            <Label>Auth token</Label>
            <Input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="HEC token / API key / ApiKey base64"
            />
          </div>
          <div className="flex items-end">
            <Button onClick={create} className="w-full">Create</Button>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Endpoint</TableHead>
              <TableHead>Last push</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Active</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  No push connectors configured.
                </TableCell>
              </TableRow>
            )}
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell className="text-xs">{KIND_LABEL[r.kind]}</TableCell>
                <TableCell className="max-w-[280px] truncate font-mono text-xs" title={r.endpoint_url}>
                  {r.endpoint_url}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {r.last_pushed_at ? new Date(r.last_pushed_at).toLocaleString() : "never"}
                  {r.last_batch_size ? ` (${r.last_batch_size})` : ""}
                </TableCell>
                <TableCell className="max-w-[220px] truncate text-xs">
                  {r.last_error ? (
                    <span className="text-destructive" title={r.last_error}>error</span>
                  ) : (
                    <span className="text-primary">ok</span>
                  )}
                </TableCell>
                <TableCell>
                  <Switch checked={r.active} onCheckedChange={(v) => toggle(r.id, v)} />
                </TableCell>
                <TableCell>
                  <Button size="sm" variant="ghost" onClick={() => remove(r.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
