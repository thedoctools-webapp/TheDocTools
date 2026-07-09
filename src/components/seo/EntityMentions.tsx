/**
 * Wave S7 | Visible entity glossary block.
 *
 * Renders a small "What is X?" definition list beneath a tool or category
 * page, sourced from the entity registry. Two jobs:
 *   1. Human: answers "what is a PDF/A?" without leaving the page.
 *   2. Machine: gives Google + LLM crawlers on-page entity coverage that
 *      lines up with the `about` / `mentions` JSON-LD graph emitted by
 *      RegistrySeo. Together they form our topical-authority signal.
 */
import { ENTITIES } from "@/seo/registry";

interface Props {
  entityIds: string[];
  heading?: string;
  className?: string;
}

const EntityMentions = ({ entityIds, heading = "In this tool", className }: Props) => {
  const items = entityIds.map((id) => ENTITIES[id]).filter(Boolean);
  if (!items.length) return null;

  return (
    <section aria-labelledby="entity-glossary-heading" className={className}>
      <h2 id="entity-glossary-heading" className="text-lg font-semibold mb-3">
        {heading}
      </h2>
      <dl className="grid gap-3 sm:grid-cols-2">
        {items.map((e) => (
          <div key={e.id} className="rounded-md border border-border/60 p-3">
            <dt className="font-medium">
              {e.name}
              {e.aka?.length ? (
                <span className="text-muted-foreground text-sm"> ({e.aka[0]})</span>
              ) : null}
            </dt>
            <dd className="text-sm text-muted-foreground mt-1">{e.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

export default EntityMentions;
