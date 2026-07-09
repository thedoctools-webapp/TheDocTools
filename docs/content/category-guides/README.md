# Category guides

Curated "how to pick" essays for every top-level category hub. Each guide
lives beside the code and is surfaced on `/category/{slug}` under the hub
answer block.

| Category | Guide |
|---|---|
| PDF | [pdf.md](./pdf.md) |
| Image | [image.md](./image.md) |
| Document | [document.md](./document.md) |
| Data | [data.md](./data.md) |
| Developer | [developer.md](./developer.md) |
| Text | [text.md](./text.md) |
| Design | [design.md](./design.md) |

## Structure

Every guide follows the same three-part shape so the hub template renders
them uniformly:

1. **Start with the outcome** | short outcome-to-tool table.
2. **Decision rules** | 3-4 numbered principles.
3. **Anti-patterns** | 2-3 bulleted mistakes to avoid.

## Editing

Update guides through the editorial calendar (`bun run content:calendar`).
Bump the parent category's `updatedAt` in `src/seo/registry/categories.ts`
when a guide changes materially so hub `<lastmod>` stays accurate.
