# Content Owners

Assigned category editors for the 380+ tool catalog. The registry is the
source of truth; this file only records who signs off on each category's copy.

| Category    | Editor lead        | Reviewer                     | Backup             |
| ----------- | ------------------ | ---------------------------- | ------------------ |
| PDF         | DocTools Editorial | DocTools PDF Engineering     | Editorial Director |
| Image       | DocTools Editorial | DocTools Image Engineering   | Editorial Director |
| Document    | DocTools Editorial | DocTools Document Engineering| Editorial Director |
| Data        | DocTools Editorial | DocTools Data Engineering    | Editorial Director |
| Developer   | DocTools Editorial | DocTools Platform Engineering| Editorial Director |
| Text        | DocTools Editorial | DocTools Editorial           | Editorial Director |
| Design      | DocTools Editorial | DocTools Design              | Editorial Director |

## Duties

- **Editor lead** | owns `answer`, `description`, `hero`, `benefits`, `useCases`
  for every tool in the category. Bumps `updatedAt` on every change.
- **Reviewer** | validates technical accuracy (compression numbers, format
  support, edge cases). Promotes tools from `expanded` -> `gold`.
- **Backup** | steps in for signoff when the primary is out; final arbiter on
  style-guide questions.

## Promotion signoff

Both editor and reviewer must approve promotion:

- `seed -> expanded` | style guide passes, Flesch >= 55, privacy marker present.
- `expanded -> gold` | full template coverage per `docs/content/tool-page-template.md`.
