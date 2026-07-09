# Programmatic Content System (Wave S8)

DocTools scales to thousands of tools. Manually authoring every landing
page (converter pairs, audience hubs, glossary entries) does not scale.
This wave derives them from the registry so every new tool or entity
instantly grows the indexable surface.

## Generators (`src/seo/programmatic.ts`)

| Function | Emits | Route pattern |
|---|---|---|
| `converterPairs()` | Every `{from}-to-{to}` pair with a real converter | `/convert/{from}-to-{to}` |
| `audienceHubs()` | Distinct `workflow.audience` values | `/for/{audience}` |
| `glossaryEntries()` | One page per registered entity | `/glossary/{entity}` |

## Pages shipped

- `GlossaryIndex` + `GlossaryEntryPage` (`src/pages/hubs/GlossaryHub.tsx`)
  — programmatic glossary with `DefinedTerm` JSON-LD and back-links to
  every tool that touches the entity.

## Rules

1. Programmatic pages must add real user value (a definition, a working
   tool link, or an answer). Empty template pages are worse than nothing.
2. Every programmatic page is indexable by default but can be flipped to
   `noindex` via the registry `indexable` flag if quality drops.
3. Sitemap generation MUST pull from these generators, not hand-authored
   arrays, so new tools appear automatically.
4. Never publish two programmatic pages that would satisfy the same
   search intent — pick one canonical, redirect the other.
