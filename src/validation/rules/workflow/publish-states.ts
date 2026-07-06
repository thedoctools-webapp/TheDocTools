// Pure state-machine predicates for publish workflows. Framework-free.
export type PublishState = "draft" | "in_review" | "published" | "archived";

const TRANSITIONS: Record<PublishState, PublishState[]> = {
  draft: ["in_review", "archived"],
  in_review: ["draft", "published", "archived"],
  published: ["archived"],
  archived: ["draft"],
};

export function canTransition(from: PublishState, to: PublishState): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertTransition(from: PublishState, to: PublishState): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid transition: ${from} -> ${to}`);
  }
}
