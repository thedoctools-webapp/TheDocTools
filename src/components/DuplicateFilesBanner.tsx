import { AlertTriangle } from "lucide-react";

interface DuplicateFilesBannerProps {
  duplicates: string[];
}

const DuplicateFilesBanner = ({ duplicates }: DuplicateFilesBannerProps) => {
  if (duplicates.length === 0) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-lg border border-warning-border bg-warning-subtle px-4 py-3 text-sm text-warning"
    >
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        Duplicate file{duplicates.length > 1 ? "s" : ""} detected: {duplicates.join(", ")}
      </span>
    </div>
  );
};

export default DuplicateFilesBanner;
