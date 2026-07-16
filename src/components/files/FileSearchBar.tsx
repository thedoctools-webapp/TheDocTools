import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { FileSearchParams } from "@/lib/files/search";

interface Props {
  params: FileSearchParams;
  onChange: (next: FileSearchParams) => void;
  className?: string;
}

const MIME_FILTERS: Array<{ label: string; value: string | undefined }> = [
  { label: "All", value: undefined },
  { label: "Images", value: "image/" },
  { label: "PDFs", value: "application/pdf" },
  { label: "Docs", value: "application/" },
  { label: "Text", value: "text/" },
];

export function FileSearchBar({ params, onChange, className }: Props) {
  return (
    <div className={className}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={params.query ?? ""}
          onChange={(e) => onChange({ ...params, query: e.target.value })}
          placeholder="Search files by name"
          className="pl-9 pr-9"
        />
        {params.query ? (
          <button
            type="button"
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => onChange({ ...params, query: "" })}
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {MIME_FILTERS.map((f) => (
          <Button
            key={f.label}
            size="sm"
            variant={params.mimePrefix === f.value ? "default" : "outline"}
            onClick={() => onChange({ ...params, mimePrefix: f.value })}
          >
            {f.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
