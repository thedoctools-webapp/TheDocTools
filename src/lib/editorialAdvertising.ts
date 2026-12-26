export type EditorialPlacement = "top" | "middle" | "bottom" | "sidebar";
export interface EditorialAdSettings {
  enabled: boolean; editorialEnabled: boolean; publisherApproved: boolean;
  publisherId: string; environment: "development" | "staging" | "production";
  placements: Record<EditorialPlacement, boolean>; excludedPaths: string[]; excludedCategories: string[];
}
/** Only a separate owner-approved activation may change the release lock. */
export const AD_RELEASE_APPROVED = false;
export const DEFAULT_AD_SETTINGS: EditorialAdSettings = {
  enabled: false, editorialEnabled: false, publisherApproved: false, publisherId: "", environment: "production",
  placements: { top: false, middle: false, bottom: false, sidebar: false }, excludedPaths: [], excludedCategories: [],
};
export function editorialPlacementDecision(settings: EditorialAdSettings, page: {
  path: string; published: boolean; reviewed: boolean; category?: string;
  surface: "editorial" | "tool" | "private"; consentVerified: boolean;
}, placement: EditorialPlacement): { allowed: boolean; reason: string } {
  if (!settings.enabled || !settings.editorialEnabled) return { allowed: false, reason: "Advertising disabled" };
  if (page.surface !== "editorial" || !/^\/blog\/[a-z0-9-]+$/.test(page.path)) return { allowed: false, reason: "Not an eligible editorial page" };
  if (!page.published || !page.reviewed) return { allowed: false, reason: "Editorial approval required" };
  if (settings.environment !== "production") return { allowed: false, reason: "No provider requests outside approved production" };
  if (!settings.publisherApproved || !/^ca-pub-\d{16}$/.test(settings.publisherId)) return { allowed: false, reason: "Verified publisher configuration required" };
  if (!page.consentVerified) return { allowed: false, reason: "Advertising consent verification required" };
  if (!settings.placements[placement] || settings.excludedPaths.includes(page.path) || (page.category && settings.excludedCategories.includes(page.category))) return { allowed: false, reason: "Placement excluded" };
  return { allowed: true, reason: "Eligible; release approval and a configured loader are still required" };
}