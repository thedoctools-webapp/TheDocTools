import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { subscribeSchemaStatus, type SchemaStatus } from "@/lib/monitoring/schemaValidator";

// Admin-only banner shown at the top of every route when startup schema
// validation flags drift on the `tools` table. Non-admins see nothing so a
// broken migration never leaks technical detail to end users.
export default function SchemaDriftBanner() {
  const { isAdmin } = useUserRole();
  const [status, setStatus] = useState<SchemaStatus | null>(null);

  useEffect(() => subscribeSchemaStatus(setStatus), []);

  if (!isAdmin || !status || status.ok) return null;

  const missing =
    status.missingColumns.length > 0
      ? status.missingColumns.join(", ")
      : "unknown (see console)";

  return (
    <div
      role="alert"
      className="sticky top-0 z-[60] flex items-start gap-3 border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="flex-1">
        <strong>Schema drift detected on `tools`.</strong> Missing columns:{" "}
        <code className="font-mono">{missing}</code>. Apply the latest migration
        before tool pages will render for end users.
      </div>
    </div>
  );
}
