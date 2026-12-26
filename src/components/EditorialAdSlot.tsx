import { AD_RELEASE_APPROVED, DEFAULT_AD_SETTINGS, editorialPlacementDecision, type EditorialPlacement } from "@/lib/editorialAdvertising";

/** Prepared placement boundary only. No scripts, fake ads or public placeholders. */
export default function EditorialAdSlot({ path, placement, published }: { path: string; placement: EditorialPlacement; published: boolean }) {
  const decision = editorialPlacementDecision(DEFAULT_AD_SETTINGS, { path, published, reviewed: false, surface: "editorial", consentVerified: false }, placement);
  if (!AD_RELEASE_APPROVED || !decision.allowed) return null;
  // Actual provider rendering stays unavailable until CMP and activation approval.
  return null;
}