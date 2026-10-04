import { Button } from "@/components/ui/button";

export type BatchMode = "single" | "batch";

/** "One file / Many files" switch shared by tools that support batch runs. */
const BatchModeTabs = ({
  mode,
  onChange,
  singleLabel = "One PDF",
  batchLabel = "Many PDFs",
}: {
  mode: BatchMode;
  onChange: (m: BatchMode) => void;
  singleLabel?: string;
  batchLabel?: string;
}) => (
  <div className="mb-6 flex gap-2" role="tablist" aria-label="Processing mode">
    {(["single", "batch"] as const).map((m) => (
      <Button
        key={m}
        role="tab"
        aria-selected={mode === m}
        variant={mode === m ? "default" : "outline"}
        size="sm"
        className="min-h-11 sm:min-h-9"
        onClick={() => onChange(m)}
      >
        {m === "single" ? singleLabel : batchLabel}
      </Button>
    ))}
  </div>
);

export default BatchModeTabs;
