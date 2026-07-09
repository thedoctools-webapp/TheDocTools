# DocTools Editorial Style Guide (Phase 4)

Source of truth for voice, tone, and mechanics across every tool page, hub, and
workflow. Enforced at build time by `scripts/audit-content.ts` and at author
time by `src/content/voice.ts`.

## Voice

- **Professional, plain, useful.** Write for a hurried professional who needs
  the job done in the next 60 seconds.
- **Verb-first.** "Compress a PDF", not "PDF compression".
- **Second person.** Speak to "you"; never "we let you".
- **Confident but honest.** Never oversell. If a step is lossy, say so.
- **Privacy is a headline value, not a footnote.** Every tool page must state
  that processing runs in the browser.

## Mechanics

- Sentence case for headings ("Compress a PDF online"), not Title Case.
- No em-dashes (`—`). Use a pipe (`|`) or a hyphen (`-`).
- Oxford comma.
- Numerals for measurable quantities (`25 MB`, `3 steps`).
- Product name is `DocTools`. Never `Doctools`, `doc tools`, or `Lovable`.
- Format shortcuts as `Ctrl + K`; call keys by their printed label.

## Forbidden phrases

`click here`, `world-class`, `cutting-edge`, `unleash`, `revolutionary`,
`game-changer`, `Lovable App`, `Lovable Generated Project`, and any literal
em-dash. See `FORBIDDEN_PHRASES` in `src/content/voice.ts`.

## CTA library

| Intent   | Primary CTA                      | Secondary CTA                       |
| -------- | -------------------------------- | ----------------------------------- |
| Convert  | "Convert a file now"             | "See related converters"            |
| Compress | "Compress a file now"            | "See other optimizers"              |
| Merge    | "Combine files now"              | "Try Split PDF"                     |
| Split    | "Split a file now"               | "Try Merge PDF"                     |
| Extract  | "Extract now"                    | "Explore the workflow"              |

CTAs are verbs, present tense, and always describe the immediate next click.

## Readability targets

- Flesch reading ease: 55 or higher on the answer + benefit blocks.
- Sentences: 20 words or fewer on average.
- Paragraphs: 3 sentences or fewer in body copy.

## Section order (canonical)

Rendered by `ToolPageContent`:

1. Hero value props
2. Benefits
3. Use cases
4. How it works
5. Best practices
6. Tips
7. Watch out for
8. Troubleshooting
9. More questions (expanded FAQs)
10. Privacy, security, accessibility
11. Author + reviewer meta
