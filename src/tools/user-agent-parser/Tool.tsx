import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_USER_AGENT_OPTIONS, type UserAgentOptions } from "./engine";

export default function UserAgentParserTool() {
  return (
    <TextToolShell<UserAgentOptions>
      config={config}
      icon={Globe}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_USER_AGENT_OPTIONS}
      actionLabel="Read user agent"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-2">
          <Label htmlFor="user-agent-text">User agent</Label>
          <Textarea id="user-agent-text" rows={3} className="font-mono text-sm" spellCheck={false} placeholder="Mozilla/5.0 ..." value={options.text} onChange={(event) => setOptions({ ...options, text: event.target.value })} />
          <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setOptions({ ...options, text: navigator.userAgent })}>Use this browser's user agent</Button>
        </div>
      )}
      specs={{ input: "One user agent string", output: "Details" }}
    />
  );
}
