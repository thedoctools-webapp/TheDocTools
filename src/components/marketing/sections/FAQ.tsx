// Wave K - FAQ section built on the shadcn Accordion primitive. Emits
// FAQPage JSON-LD when `jsonLd` is true so search engines can surface the
// answers as rich results. Answers accept ReactNode so builder-provided
// copy renders as normal JSX (no unsanitized HTML).
import * as React from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

export interface FAQItem {
  question: string;
  /** Rendered as normal JSX; keep to plain text for JSON-LD accuracy. */
  answer: React.ReactNode;
  /** Optional plain-text answer used for JSON-LD when `answer` is JSX. */
  answerText?: string;
}

interface FAQProps {
  items: FAQItem[];
  className?: string;
  jsonLd?: boolean;
}

function nodeToText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeToText).join(" ");
  if (React.isValidElement(node)) return nodeToText((node.props as { children?: React.ReactNode }).children);
  return "";
}

export function FAQ({ items, className, jsonLd = false }: FAQProps) {
  const schema = jsonLd
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: items.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answerText ?? nodeToText(item.answer),
          },
        })),
      }
    : null;

  return (
    <>
      <Accordion type="single" collapsible className={cn("mx-auto max-w-3xl", className)}>
        {items.map((item, i) => (
          <AccordionItem key={i} value={`faq-${i}`}>
            <AccordionTrigger className="text-left text-base font-medium">
              {item.question}
            </AccordionTrigger>
            <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
              {item.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      {schema ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ) : null}
    </>
  );
}
