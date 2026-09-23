/**
 * Phase 4 | Canonical content template for every tool page.
 *
 * Consumes the optional `content` block on a registry `Tool` and renders every
 * populated section in a consistent order with consistent semantics. Missing
 * sections are silently skipped so tools can grow from `seed` to `gold`
 * without template churn.
 *
 * Section order is fixed and audited by `scripts/audit-content.ts`:
 *   Hero value props | Benefits | Use cases | How it works | Best practices
 *   | Tips | Warnings | Troubleshooting | Expanded FAQs | Privacy | Security
 *   | Accessibility | Author + editorial meta
 */
import type { Tool } from "@/seo/registry/tools";

interface Props {
  tool: Tool;
}

const H2 = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mt-12 mb-4 font-heading text-2xl font-semibold tracking-tight">{children}</h2>
);

const H3 = ({ children }: { children: React.ReactNode }) => (
  <h3 className="mb-1 font-medium">{children}</h3>
);

export const ToolPageContent = ({ tool }: Props) => {
  const c = tool.content;
  if (!c) return null;

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-8 text-sm leading-relaxed text-muted-foreground">
      {c.hero?.valueProps && c.hero.valueProps.length > 0 && (
        <ul className="grid gap-2 rounded-lg border border-border/60 bg-card/40 p-4 sm:grid-cols-2">
          {c.hero.valueProps.map((v) => (
            <li key={v} className="flex gap-2 text-foreground">
              <span aria-hidden className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>{v}</span>
            </li>
          ))}
        </ul>
      )}

      {c.benefits && c.benefits.length > 0 && (
        <>
          <H2>Why use this tool</H2>
          <div className="grid gap-4 sm:grid-cols-2">
            {c.benefits.map((b) => (
              <div key={b.title}>
                <H3>{b.title}</H3>
                <p>{b.body}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {c.useCases && c.useCases.length > 0 && (
        <>
          <H2>Real-world use cases</H2>
          <ul className="space-y-3">
            {c.useCases.map((u) => (
              <li key={u.audience + u.scenario} className="rounded-md border border-border/40 p-3">
                <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{u.audience}</div>
                <div className="text-foreground">{u.scenario}</div>
                <div className="mt-1 text-xs">Outcome: {u.outcome}</div>
              </li>
            ))}
          </ul>
        </>
      )}

      {tool.howTo && tool.howTo.length > 0 && (
        <>
          <H2>How it works</H2>
          <ol className="list-decimal space-y-2 pl-5 marker:text-primary">
            {tool.howTo.map((s) => (
              <li key={s.name}>
                <span className="font-medium text-foreground">{s.name}.</span> {s.text}
              </li>
            ))}
          </ol>
        </>
      )}

      {c.bestPractices && c.bestPractices.length > 0 && (
        <>
          <H2>Best practices</H2>
          <ul className="list-disc space-y-1 pl-5">
            {c.bestPractices.map((b) => <li key={b}>{b}</li>)}
          </ul>
        </>
      )}

      {c.tips && c.tips.length > 0 && (
        <>
          <H2>Tips</H2>
          <ul className="list-disc space-y-1 pl-5">
            {c.tips.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </>
      )}

      {c.warnings && c.warnings.length > 0 && (
        <>
          <H2>Watch out for</H2>
          <ul className="list-disc space-y-1 pl-5 text-foreground">
            {c.warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
        </>
      )}

      {c.troubleshooting && c.troubleshooting.length > 0 && (
        <>
          <H2>Troubleshooting</H2>
          <dl className="space-y-3">
            {c.troubleshooting.map((r) => (
              <div key={r.symptom} className="rounded-md border border-border/40 p-3">
                <dt className="font-medium text-foreground">{r.symptom}</dt>
                <dd className="mt-1">Cause: {r.cause}</dd>
                <dd>Fix: {r.fix}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {c.expandedFaqs && c.expandedFaqs.length > 0 && (
        <>
          <H2>More questions</H2>
          <dl className="space-y-3">
            {c.expandedFaqs.map((f) => (
              <div key={f.q}>
                <dt className="font-medium text-foreground">{f.q}</dt>
                <dd className="mt-1">{f.a}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {(c.privacyNote || c.securityNote || c.accessibilityNote) && (
        <>
          <H2>Privacy, security, and accessibility</H2>
          <div className="space-y-2">
            {c.privacyNote && <p><strong className="text-foreground">Privacy:</strong> {c.privacyNote}</p>}
            {c.securityNote && <p><strong className="text-foreground">Security:</strong> {c.securityNote}</p>}
            {c.accessibilityNote && <p><strong className="text-foreground">Accessibility:</strong> {c.accessibilityNote}</p>}
          </div>
        </>
      )}

      {(c.author || c.reviewer) && (
        <p className="mt-10 text-xs">
          {c.author && <>Written by {c.author}. </>}
          {c.reviewer && <>Reviewed by {c.reviewer}. </>}
          Last updated {tool.updatedAt}.
        </p>
      )}
    </section>
  );
};

export default ToolPageContent;
