/**
 * Phase 2 | Canonical twelve-section tool page body.
 *
 * Renders, in fixed order: trust pills, hero checklist, answer block,
 * quick start, benefits, personas, mechanism, FAQ accordion, related tools,
 * trust badges and the last-updated line. Copy comes from
 * `getToolContent()`, so all 350+ tool pages stay consistent without any
 * per-page authoring.
 */
import { Link } from "react-router-dom";
import { Check, Lock, ShieldCheck, Zap } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { GeneratedToolContent } from "@/seo/toolContent";

const H2 = ({ children, id }: { children: React.ReactNode; id?: string }) => (
  <h2 id={id} className="mt-12 mb-4 font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
    {children}
  </h2>
);

export const ToolPageSections = ({ content }: { content: GeneratedToolContent }) => (
  <section className="mt-10 text-sm leading-relaxed text-muted-foreground">
    {/* 1 | Trust pills */}
    {content.trustPills.length > 0 && (
      <ul className="flex flex-wrap gap-2" aria-label="Tool guarantees">
        {content.trustPills.map((p) => (
          <li
            key={p}
            className="rounded-full border border-border/60 bg-card/50 px-3 py-1 text-xs font-medium text-foreground"
          >
            {p}
          </li>
        ))}
      </ul>
    )}

    {/* 2 | Answer block */}
    <div className="mt-6 rounded-xl border border-border/60 bg-card/40 p-4">
      <p className="text-foreground">{content.answer}</p>
    </div>

    {/* 3 | Why use this tool */}
    {content.checklist.length > 0 && (
      <>
        <H2>Why use {content.title}</H2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {content.checklist.map((c) => (
            <li key={c} className="flex gap-2">
              <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{c}</span>
            </li>
          ))}
        </ul>
      </>
    )}

    {/* 4 | Privacy note */}
    <p className="mt-6 flex gap-2 rounded-lg border border-border/40 p-3">
      <Lock aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <span>{content.privacyNote}</span>
    </p>

    {/* 5 | Quick start */}
    {content.steps.length > 0 && (
      <>
        <H2>How to use {content.title}</H2>
        <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-primary">
          {content.steps.map((s) => (
            <li key={s.title}>
              <span className="font-medium text-foreground">{s.title}.</span> {s.text}
            </li>
          ))}
        </ol>
      </>
    )}

    {/* 6 | Benefits */}
    {content.benefits.length > 0 && (
      <>
        <H2>Key benefits</H2>
        <div className="grid gap-4 sm:grid-cols-2">
          {content.benefits.map((b) => (
            <div key={b.title} className="rounded-lg border border-border/40 p-3">
              <h3 className="mb-1 font-medium text-foreground">{b.title}</h3>
              <p>{b.body}</p>
            </div>
          ))}
        </div>
      </>
    )}

    {/* 7 | Personas */}
    {content.personas.length > 0 && (
      <>
        <H2>Who it is for</H2>
        <ul className="space-y-3">
          {content.personas.map((p) => (
            <li key={p.name}>
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{p.name}</span>
              <p>{p.body}</p>
            </li>
          ))}
        </ul>
      </>
    )}

    {/* 8 | Mechanism */}
    <H2>How it works under the hood</H2>
    <p>{content.mechanism}</p>

    {/* 9 | FAQ */}
    {content.faqs.length > 0 && (
      <>
        <H2 id="faq">Frequently asked questions</H2>
        <Accordion type="single" collapsible className="w-full">
          {content.faqs.map((f, i) => (
            <AccordionItem key={f.q} value={`faq-${i}`}>
              <AccordionTrigger className="text-left text-foreground">{f.q}</AccordionTrigger>
              <AccordionContent>{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </>
    )}

    {/* 10 | Related tools */}
    {content.related.length > 0 && (
      <>
        <H2>Related tools</H2>
        <div className="grid gap-3 sm:grid-cols-3">
          {content.related.map((r) => (
            <Link
              key={r.href}
              to={r.href}
              className="rounded-lg border border-border/50 p-3 transition-colors hover:border-primary/60 hover:bg-card/50"
            >
              <span className="block font-medium text-foreground">{r.title}</span>
              <span className="mt-1 block text-xs">{r.description}</span>
            </Link>
          ))}
        </div>
      </>
    )}

    {/* 11 | Trust badges */}
    <div className="mt-10 flex flex-wrap gap-4 border-t border-border/40 pt-6 text-xs">
      {!content.outside && (
        <>
          <span className="flex items-center gap-1.5">
            <ShieldCheck aria-hidden className="h-4 w-4 text-primary" /> No uploads, no tracking of file content
          </span>
          <span className="flex items-center gap-1.5">
            <Zap aria-hidden className="h-4 w-4 text-primary" /> Runs on your device, no upload wait
          </span>
        </>
      )}
      <span className="flex items-center gap-1.5">
        <Lock aria-hidden className="h-4 w-4 text-primary" /> Free, with no account required
      </span>
    </div>

    {/* 12 | Last updated */}
    <p className="mt-4 text-xs">
      Last updated <time dateTime={content.updatedAt}>{content.updatedAt}</time>.
    </p>
  </section>
);

export default ToolPageSections;
