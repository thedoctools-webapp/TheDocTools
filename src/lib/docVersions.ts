// Docs version registry. Scaffolds a version selector UI in advance of the
// multi-version schema (P20) that will add a `version` column to doc_pages.
// Until then, only "v2026" (current) is live; older versions render as
// archived stubs so the selector is real, not decorative.

export interface DocVersion {
  id: string;
  label: string;
  status: "current" | "archived" | "beta";
  releasedAt: string;
}

export const docVersions: DocVersion[] = [
  { id: "v2026", label: "v2026 (current)", status: "current", releasedAt: "2026-01-15" },
  { id: "v2025", label: "v2025", status: "archived", releasedAt: "2025-01-10" },
  { id: "v2024", label: "v2024", status: "archived", releasedAt: "2024-02-01" },
];

export const currentDocVersion = docVersions.find((v) => v.status === "current")!;

export function getDocVersion(id: string | null | undefined): DocVersion {
  if (!id) return currentDocVersion;
  return docVersions.find((v) => v.id === id) ?? currentDocVersion;
}
