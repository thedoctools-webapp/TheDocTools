// The notice every document converter shows: where the work happens, and what the result does not keep exactly.
import { AlertTriangle, MonitorSmartphone } from "lucide-react";

export function ConversionNotice({ keeps, differs }: { keeps: string; differs: string }) {
  return (
    <div className="space-y-2">
      <p className="flex items-start gap-2 rounded-xl border border-border bg-card p-3 text-sm text-foreground">
        <MonitorSmartphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span><strong className="font-semibold">Converted on this device.</strong> Your browser reads the file and builds the result in its own memory. Nothing is sent to a server or to another service, nothing is stored, and the result is cleared when you start over or leave this page.</span>
      </p>
      <p className="flex items-start gap-2 rounded-xl border border-border bg-muted p-3 text-sm text-foreground" role="note">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span><strong className="font-semibold">Kept:</strong> {keeps} <strong className="font-semibold">Not kept exactly:</strong> {differs}</span>
      </p>
    </div>
  );
}
