// Breadcrumb showing the folder path for the current selection.
import { useEffect, useState } from "react";
import { getFolderPath } from "@/lib/files";
import type { FileFolder } from "@/lib/files/types";
import { ChevronRight, Home } from "lucide-react";

interface Props {
  folderId: string | null;
  onNavigate: (id: string | null) => void;
}

export function FolderBreadcrumb({ folderId, onNavigate }: Props) {
  const [chain, setChain] = useState<FileFolder[]>([]);

  useEffect(() => {
    let cancelled = false;
    getFolderPath(folderId)
      .then((c) => !cancelled && setChain(c))
      .catch(() => !cancelled && setChain([]));
    return () => {
      cancelled = true;
    };
  }, [folderId]);

  return (
    <nav className="flex items-center gap-1 text-sm text-muted-foreground" aria-label="Folder path">
      <button type="button" className="flex items-center gap-1 hover:text-foreground" onClick={() => onNavigate(null)}>
        <Home className="h-3.5 w-3.5" /> All files
      </button>
      {chain.map((f) => (
        <span key={f.id} className="flex items-center gap-1">
          <ChevronRight className="h-3.5 w-3.5" />
          <button
            type="button"
            className={`hover:text-foreground ${f.id === folderId ? "font-medium text-foreground" : ""}`}
            onClick={() => onNavigate(f.id)}
          >
            {f.name}
          </button>
        </span>
      ))}
    </nav>
  );
}

export default FolderBreadcrumb;
