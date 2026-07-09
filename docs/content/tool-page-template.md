# Standard Tool Page Content Template

Every tool page ships with the same skeleton, powered by
`src/components/tool/ToolPageContent.tsx` reading `Tool.content` from the
registry. Missing sections are dropped silently, so authors grow a tool from
`seed` -> `expanded` -> `gold` without touching the template.

## Registry entry checklist (`gold`)

```ts
t({
  id: "png-to-webp",
  slug: "png-to-webp",
  name: "PNG to WebP",
  h1: "Convert PNG to WebP online",
  answer: "...", // 40-60 words, ends with privacy line
  description: "...", // 150-160 chars, SERP-facing
  primaryKeyword: "png to webp",
  secondaryKeywords: ["convert png to webp"],
  categoryId: "image",
  subcategoryId: "image-convert",
  intent: "convert",
  inputFormats: ["png"],
  outputFormats: ["webp"],
  entityIds: ["png", "webp"],
  relatedIds: ["webp-to-png", "jpg-to-webp", "png-compressor"],
  faqs: [{ q, a }, ...],       // 3-5 short SERP-friendly FAQs
  howTo: [{ name, text }, ...], // 3-5 steps
  updatedAt: "2026-07-09",
  indexable: true,
  content: {
    status: "gold",
    hero: {
      eyebrow: "Image | Convert",
      headline: "Verb-first outcome sentence",
      subheadline: "One-sentence value prop that ends with the privacy line.",
      valueProps: [
        "Concrete outcome 1",
        "Concrete outcome 2",
        "Concrete outcome 3",
        "Files never leave your device",
      ],
    },
    benefits: [
      { title: "Benefit title", body: "One paragraph, 2 sentences max." },
      // 3 benefits total
    ],
    useCases: [
      { audience: "Marketers", scenario: "...", outcome: "..." },
      // 2-4 use cases across distinct audiences
    ],
    bestPractices: ["Do X first.", "Avoid Y."],
    tips: ["Keyboard shortcut Ctrl + K.", "Batch up to N at a time."],
    warnings: ["Signed files lose signature after re-encoding."],
    troubleshooting: [
      { symptom: "...", cause: "...", fix: "..." },
    ],
    expandedFaqs: [
      { q: "Longer or more technical question", a: "2-3 sentence answer" },
    ],
    privacyNote: "Every step runs client-side ...",
    accessibilityNote: "Fully keyboard operable ...",
    glossaryRefs: ["png", "webp"],
    cta: { primary: "Convert an image now", secondary: "See related converters" },
    author: "DocTools Editorial",
    reviewer: "DocTools Image Engineering",
  },
});
```

## Word budgets

| Section        | Target words          |
| -------------- | --------------------- |
| `answer`       | 40-60                 |
| `description`  | 150-160 chars         |
| `hero.subheadline` | 15-25 words       |
| Each `benefits[i].body` | 20-40 words  |
| Each `useCases[i].scenario` | 8-16 words |
| `expandedFaqs[i].a` | 30-70 words     |
