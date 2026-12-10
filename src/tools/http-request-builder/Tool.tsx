import { Globe } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_OPTIONS, METHODS, type HttpMethod, type HttpRequestOptions } from "./engine";

export default function HttpRequestBuilderTool() {
  return (
    <TextToolShell<HttpRequestOptions>
      config={config}
      icon={Globe}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_OPTIONS}
      actionLabel="Build request"
      safetyNotice="Nothing is sent. This tool only writes the request out for you to run yourself."
      safetyNoticeTone="info"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <ChoiceRow<HttpMethod> label="Method" value={options.method} choices={METHODS.map((method) => [method, method] as const)} onChange={(method) => setOptions({ ...options, method })} />
          <div className="space-y-1">
            <Label htmlFor="http-url">Address</Label>
            <Input id="http-url" className="h-11 font-mono" type="url" inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://api.example.com/users" value={options.url} onChange={(event) => setOptions({ ...options, url: event.target.value })} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="http-headers">Headers, one per line (optional)</Label>
              <Textarea id="http-headers" rows={6} className="font-mono text-sm" spellCheck={false} placeholder={"Content-Type: application/json\nAuthorization: Bearer your-token"} value={options.headers} onChange={(event) => setOptions({ ...options, headers: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="http-body">Body (optional)</Label>
              <Textarea id="http-body" rows={6} className="font-mono text-sm" spellCheck={false} placeholder={'{"name": "Alice"}'} value={options.body} onChange={(event) => setOptions({ ...options, body: event.target.value })} />
            </div>
          </div>
        </div>
      )}
      specs={{ input: "Request details", output: "curl, fetch and HTTP text" }}
    />
  );
}
