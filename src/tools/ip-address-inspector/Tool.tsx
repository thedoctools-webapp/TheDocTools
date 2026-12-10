import { Network } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_IP_OPTIONS, type IpOptions } from "./engine";

export default function IpAddressInspectorTool() {
  return (
    <TextToolShell<IpOptions>
      config={config}
      icon={Network}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_IP_OPTIONS}
      actionLabel="Inspect address"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-1">
          <Label htmlFor="ip-address">IP address</Label>
          <Input id="ip-address" className="h-11 font-mono" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="192.168.1.10/24" value={options.address} onChange={(event) => setOptions({ ...options, address: event.target.value })} />
          <p className="text-xs text-muted-foreground">IPv4 or IPv6. Add a prefix such as /24 to see the network range.</p>
        </div>
      )}
      specs={{ input: "IPv4 or IPv6 address", output: "Details" }}
    />
  );
}
