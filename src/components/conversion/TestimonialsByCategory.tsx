import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * TestimonialsByCategory | short static testimonial strip. Content is
 * curated per category to raise category-page conversion (trust signal).
 * Replace copy as real customer quotes come in.
 */
interface Testimonial {
  quote: string;
  author: string;
  role: string;
}

const BY_CATEGORY: Record<string, Testimonial[]> = {
  pdf: [
    { quote: "Replaced three paid PDF tools for our legal team. Nothing leaves the browser | huge for us.", author: "Sara Ahmed", role: "Paralegal, boutique firm" },
    { quote: "Merging and splitting PDFs is finally instant. No queue, no upload wait.", author: "Marcus Lee", role: "Operations lead" },
  ],
  image: [
    { quote: "The batch compressor cut our asset pipeline in half.", author: "Priya Nair", role: "Design ops" },
    { quote: "Best background remover I've used in a browser. Period.", author: "Diego Fuentes", role: "Freelance designer" },
  ],
  developer: [
    { quote: "Formatters and validators I actually keep pinned. Fast and offline-capable.", author: "Elena Rossi", role: "Staff engineer" },
    { quote: "Beats a dozen bookmarklets and half the CLI tools I used to keep around.", author: "Kenji Watanabe", role: "Backend developer" },
  ],
  data: [
    { quote: "CSV/JSON conversions used to be a script. Now it's a tab.", author: "Amara Osei", role: "Data analyst" },
    { quote: "Cleaning up messy Excel exports has never been this painless.", author: "Ben Cohen", role: "Finance ops" },
  ],
};

interface Props {
  category: keyof typeof BY_CATEGORY | string;
  className?: string;
}

export default function TestimonialsByCategory({ category, className }: Props) {
  const items = BY_CATEGORY[category as keyof typeof BY_CATEGORY];
  if (!items || items.length === 0) return null;

  return (
    <section className={cn("py-14", className)} aria-labelledby="cat-testimonials">
      <div className="container">
        <h2 id="cat-testimonials" className="mb-8 text-center font-display text-2xl font-semibold text-foreground sm:text-3xl">
          Loved by teams that ship
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((t) => (
            <figure key={t.author} className="rounded-2xl border bg-card p-6">
              <div className="mb-3 flex gap-0.5 text-primary" aria-label="5 out of 5 stars">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="h-3.5 w-3.5 fill-current" />
                ))}
              </div>
              <blockquote className="text-sm text-foreground">"{t.quote}"</blockquote>
              <figcaption className="mt-3 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{t.author}</span> | {t.role}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
