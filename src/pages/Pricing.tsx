import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Check, Minus, Shield, Zap, LockKeyhole } from "lucide-react";
import { motion } from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { trackFunnel } from "@/lib/funnel";
import { cn } from "@/lib/utils";
import { usePlansCatalog, formatFeatureValue } from "@/hooks/usePlans";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { Skeleton } from "@/components/ui/skeleton";
import { getPageSEO, SITE_ORIGIN } from "@/lib/seoConfig";

type Billing = "monthly" | "yearly";

const faqs = [
  {
    question: "Is there really a free plan?",
    answer:
      "Yes. The Free plan includes 5 tasks per day with files up to 25 MB. No credit card required, ever.",
  },
  {
    question: "How does the yearly discount work?",
    answer:
      "Switch to yearly billing and save roughly 20% on Pro and Business plans. You're billed once a year and can cancel anytime.",
  },
  {
    question: "What payment methods do you accept?",
    answer:
      "All major credit cards (Visa, Mastercard, Amex) plus Apple Pay and Google Pay. Business plans can also pay by bank transfer.",
  },
  {
    question: "Can I cancel anytime?",
    answer:
      "Yes. Cancel from your dashboard in two clicks. You keep Pro access until the end of the current billing period.",
  },
  {
    question: "Is my data really private?",
    answer:
      "All processing happens in your browser via WebAssembly. Files are never uploaded to our servers, so we can't see or store them.",
  },
  {
    question: "Do you offer a student discount?",
    answer:
      "Yes | students get 50% off Pro plans with a valid .edu email address. Contact support after signing up.",
  },
];

const Pricing = () => {
  const [billing, setBilling] = useState<Billing>("monthly");
  const { plans, features, planFeatures, loading } = usePlansCatalog();
  const { get } = useSiteSettings();

  useEffect(() => {
    trackFunnel("pricing_viewed");
  }, []);


  const heroTitle = get("pricing.hero_title", "Simple, transparent pricing");
  const heroSubtitle = get(
    "pricing.hero_subtitle",
    "All 350+ tools are 100% free right now. Paid plans below are a preview of what's coming next."
  );

  const rows = useMemo(() => {
    return features.map((f) => ({
      feature: f,
      values: plans.map((p) =>
        formatFeatureValue(
          f,
          planFeatures.find((pf) => pf.plan_id === p.id && pf.feature_id === f.id)
        )
      ),
    }));
  }, [features, plans, planFeatures]);

  const seo = getPageSEO("/pricing");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={seo.title} description={seo.description} canonical={`${SITE_ORIGIN}/pricing`} jsonLd={jsonLd} />
      <Header />
      <main className="flex-1">
        {/* Hero */}
        <section className="pt-20 pb-12">
          <div className="container max-w-6xl">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center"
            >
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-success-border bg-success-subtle px-3 py-1 text-xs font-semibold text-success">
                <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
                Free during beta | every tool, no limits
              </div>
              <h1 className="font-display text-4xl font-bold text-foreground sm:text-5xl">
                {heroTitle}
              </h1>
              <p className="mt-4 text-lg text-muted-foreground">{heroSubtitle}</p>

              <div className="mt-8 inline-flex items-center rounded-full border bg-card p-1">
                {(["monthly", "yearly"] as Billing[]).map((opt) => (
                  <button
                    key={opt}
                    onClick={() => setBilling(opt)}
                    className={cn(
                      "relative rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                      billing === opt
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {opt === "monthly" ? "Monthly" : "Yearly"}
                    {opt === "yearly" && (
                      <span className="ml-1.5 rounded-full bg-success-subtle px-1.5 py-0.5 text-[10px] font-semibold text-success">
                        -20%
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* Plans */}
        <section className="pb-20">
          <div className="container max-w-6xl">
            {loading ? (
              <div className="grid gap-6 md:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-96 w-full" />
                ))}
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-3">
                {plans.map((plan, index) => {
                  const cents =
                    billing === "monthly" ? plan.price_monthly_cents : plan.price_yearly_cents;
                  const displayPrice = billing === "yearly" ? cents / 12 / 100 : cents / 100;
                  const isFree = cents === 0;
                  const isPopular = plan.slug === "free";
                  const available = plan.slug === "free";
                  return (
                    <motion.div
                      key={plan.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.08 }}
                      className={cn(
                        "relative rounded-2xl border bg-card p-8",
                        isPopular
                          ? "border-primary shadow-lg ring-1 ring-primary/40"
                          : "border-border"
                      )}
                    >
                      {isPopular && (
                        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                          {available ? "Available now" : "Most popular"}
                        </span>
                      )}
                      {!available && (
                        <span className="absolute -top-3 right-4 rounded-full border bg-card px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Coming soon
                        </span>
                      )}
                      <div className="mb-6">
                        <h3 className="text-xl font-bold text-foreground">{plan.name}</h3>
                        {plan.description && (
                          <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
                        )}
                      </div>
                      <div className="mb-6 flex items-baseline gap-1">
                        <span className="font-display text-4xl font-bold text-foreground">
                          ${isFree ? 0 : displayPrice.toFixed(0)}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          /{billing === "monthly" ? "mo" : "mo, billed yearly"}
                        </span>
                      </div>
                      {available ? (
                        <Button asChild className="w-full">
                          <Link to="/#tools">Use all tools now</Link>
                        </Button>
                      ) : (
                        <Button className="w-full" variant="outline" disabled>
                          {plan.slug === "business" ? "Notify me" : "Coming soon"}
                        </Button>
                      )}
                      <ul className="mt-6 space-y-2.5">
                        {rows.slice(0, 6).map((row, i) => {
                          const v = row.values[index];
                          const enabled = typeof v === "boolean" ? v : true;
                          return (
                            <li
                              key={row.feature.id}
                              className={cn(
                                "flex items-start gap-2 text-sm",
                                enabled ? "text-foreground" : "text-muted-foreground/60"
                              )}
                            >
                              {enabled ? (
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                              ) : (
                                <Minus className="mt-0.5 h-4 w-4 shrink-0" />
                              )}
                              <span>
                                {row.feature.name}
                                {typeof v !== "boolean" && v ? `: ${v}` : ""}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Trust strip */}
            <div className="mt-16 grid gap-4 rounded-2xl border bg-card/50 p-6 sm:grid-cols-3">
              {[
                { icon: Shield, label: "Browser-only", body: "Files never touch our servers." },
                { icon: Zap, label: "No upload", body: "Processing happens on your device." },
                { icon: LockKeyhole, label: "Private", body: "Your files stay on your device." },
              ].map((it) => (
                <div key={it.label} className="flex items-start gap-3">
                  <div className="rounded-lg bg-primary/10 p-2">
                    <it.icon className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{it.label}</p>
                    <p className="text-xs text-muted-foreground">{it.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Compare table */}
        {!loading && plans.length > 0 && rows.length > 0 && (
          <section className="py-16 bg-muted/30">
            <div className="container max-w-5xl">
              <h2 className="font-display text-3xl font-bold text-foreground text-center mb-10">
                Compare plans
              </h2>
              <div className="overflow-x-auto rounded-2xl border bg-card">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                        Feature
                      </th>
                      {plans.map((p) => (
                        <th
                          key={p.id}
                          className={cn(
                            "px-4 py-3 text-left font-semibold text-foreground",
                            p.slug === "free" && "text-primary"
                          )}
                        >
                          {p.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.feature.id} className="border-b last:border-b-0">
                        <td className="px-4 py-3 text-muted-foreground">{row.feature.name}</td>
                        {row.values.map((v, i) => (
                          <td key={i} className="px-4 py-3 text-foreground">
                            {typeof v === "boolean" ? (
                              v ? (
                                <Check className="h-4 w-4 text-primary" />
                              ) : (
                                <Minus className="h-4 w-4 text-muted-foreground/40" />
                              )
                            ) : (
                              v
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* FAQ */}
        <section className="py-20">
          <div className="container max-w-3xl">
            <h2 className="font-display text-3xl font-bold text-foreground text-center mb-12">
              Frequently asked questions
            </h2>
            <Accordion type="single" collapsible className="w-full">
              {faqs.map((faq, index) => (
                <AccordionItem key={index} value={`item-${index}`}>
                  <AccordionTrigger className="text-left text-foreground">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* CTA */}
        <section className="pb-24">
          <div className="container max-w-4xl">
            <div className="rounded-3xl border bg-gradient-to-br from-primary/10 via-card to-card p-10 text-center">
              <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                Ready to get more done?
              </h2>
              <p className="mt-3 text-muted-foreground">
                Join thousands of professionals using DocTools every day.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button asChild size="lg">
                  <Link to="/register">Start free</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/contact">Talk to sales</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default Pricing;
