import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * ComparisonTable | drop-in "us vs them" primitive for tool and landing pages.
 * Data-driven so a single component covers all 380 tools' comparisons.
 */
export interface ComparisonRow {
  feature: string;
  us: boolean | string;
  competitors: Array<boolean | string>;
}

interface Props {
  competitors: string[];
  rows: ComparisonRow[];
  className?: string;
  usLabel?: string;
}

function Cell({ value }: { value: boolean | string }) {
  if (value === true) return <Check className="mx-auto h-4 w-4 text-success" aria-label="Yes" />;
  if (value === false) return <Minus className="mx-auto h-4 w-4 text-muted-foreground/50" aria-label="No" />;
  return <span className="text-xs text-foreground">{value}</span>;
}

export default function ComparisonTable({ competitors, rows, className, usLabel = "DocTools" }: Props) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border bg-card", className)}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Feature
              </th>
              <th className="px-4 py-3 text-center text-xs font-semibold text-primary">
                {usLabel}
              </th>
              {competitors.map((c) => (
                <th key={c} className="px-4 py-3 text-center text-xs font-semibold text-muted-foreground">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.feature} className="border-b last:border-b-0">
                <td className="px-4 py-3 text-foreground">{row.feature}</td>
                <td className="bg-primary/5 px-4 py-3 text-center">
                  <Cell value={row.us} />
                </td>
                {row.competitors.map((v, i) => (
                  <td key={i} className="px-4 py-3 text-center">
                    <Cell value={v} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
