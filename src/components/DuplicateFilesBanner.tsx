import { AlertTriangle } from "lucide-react";

interface DuplicateFilesBannerProps {
  duplicates: string[];
}

const DuplicateFilesBanner = ({ duplicates }: DuplicateFilesBannerProps) => {
  if (duplicates.length === 0) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-500"
    >
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>
        Duplicate file{duplicates.length > 1 ? "s" : ""} detected: {duplicates.join(", ")}
      </span>
    </div>
  );
};

export default DuplicateFilesBanner;
