import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Check, Minus, Shield, Zap, Users } from "lucide-react";
import { motion } from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Link } from "react-router-dom";
import { useState } from "react";
import { cn } from "@/lib/utils";

type Billing = "monthly" | "yearly";

const plans = [
  {
    name: "Free",
    description: "Everything, free during beta",
    price: { monthly: 0, yearly: 0 },
    cta: "Use all tools now",
    href: "/#tools",
    popular: true,
    available: true,
    badge: "Available now",
    features: [
      "Unlimited tasks",
      "All 380+ tools",
      "Files up to 100 MB",
      "100% client-side processing",
      "No account required",
    ],
  },
  {
    name: "Pro",
    description: "For professionals who do this daily",
    price: { monthly: 9, yearly: 7 },
    cta: "Coming soon",
    href: "#",
    popular: false,
    available: false,
    features: [
      "Everything in Free",
      "Files up to 4 GB",
      "Batch processing",
      "Priority compute",
      "Cloud sync across devices",
      "Email support",
    ],
  },
  {
    name: "Business",
    description: "For teams and organizations",
    price: { monthly: 29, yearly: 24 },
    cta: "Notify me",
    href: "/contact",
    popular: false,
    available: false,
    features: [
      "Everything in Pro",
      "Up to 25 seats",
      "SSO (SAML, Google)",
      "Centralized billing",
      "Usage analytics",
      "Dedicated support",
    ],
  },
];

const compare = [
  { label: "Daily tasks", values: ["5 / day", "Unlimited", "Unlimited"] },
  { label: "Max file size", values: ["25 MB", "4 GB", "4 GB"] },
  { label: "Batch processing", values: [false, true, true] },
  { label: "Priority compute", values: [false, true, true] },
  { label: "Team seats", values: ["1", "1", "Up to 25"] },
  { label: "SSO (SAML/Google)", values: [false, false, true] },
  { label: "Usage analytics", values: [false, false, true] },
  { label: "Support", values: ["Community", "Email", "Dedicated"] },
];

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

  return (
    <div className="flex min-h-screen flex-col bg-background">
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
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-500">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Free during beta | every tool, no limits
              </div>
              <h1 className="font-display text-4xl font-bold text-foreground sm:text-5xl">
                Simple, transparent pricing
              </h1>
              <p className="mt-4 text-lg text-muted-foreground">
                All 380+ tools are 100% free right now. Paid plans below are a preview of what's coming next.
              </p>

              {/* Billing toggle */}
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
                      <span className="ml-1.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-500">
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
            <div className="grid gap-6 md:grid-cols-3">
              {plans.map((plan, index) => {
                const price = plan.price[billing];
                return (
                  <motion.div
                    key={plan.name}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.08 }}
                    className={cn(
                      "relative rounded-2xl border bg-card p-8",
                      plan.popular
                        ? "border-primary shadow-lg ring-1 ring-primary/40"
                        : "border-border"
                    )}
                  >
                    {plan.popular && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                        {plan.badge ?? "Most popular"}
                      </span>
                    )}
                    {!plan.available && (
                      <span className="absolute -top-3 right-4 rounded-full border bg-card px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Coming soon
                      </span>
                    )}
                    <div className="mb-6">
                      <h3 className="text-xl font-bold text-foreground">{plan.name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
                    </div>
                    <div className="mb-6 flex items-baseline gap-1">
                      <span className="font-display text-4xl font-bold text-foreground">
                        ${price}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        /{billing === "monthly" ? "mo" : "mo, billed yearly"}
                      </span>
                    </div>
                    {plan.available ? (
                      <Button asChild className="w-full" variant="default">
                        <Link to={plan.href}>{plan.cta}</Link>
                      </Button>
                    ) : (
                      <Button className="w-full" variant="outline" disabled>
                        {plan.cta}
                      </Button>
                    )}
                    <ul className="mt-6 space-y-2.5">
                      {plan.features.map((f) => (
                        <li
                          key={f}
                          className="flex items-start gap-2 text-sm text-foreground"
                        >
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                );
              })}
            </div>

            {/* Trust strip */}
            <div className="mt-16 grid gap-4 rounded-2xl border bg-card/50 p-6 sm:grid-cols-3">
              {[
                { icon: Shield, label: "Browser-only", body: "Files never touch our servers." },
                { icon: Zap, label: "Instant", body: "WebAssembly compute, zero round-trips." },
                { icon: Users, label: "Trusted", body: "Used by 50,000+ professionals." },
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
        <section className="py-16 bg-muted/30">
          <div className="container max-w-5xl">
            <h2 className="font-display text-3xl font-bold text-foreground text-center mb-10">
              Compare plans
            </h2>
            <div className="overflow-x-auto rounded-2xl border bg-card">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Feature</th>
                    {plans.map((p) => (
                      <th
                        key={p.name}
                        className={cn(
                          "px-4 py-3 text-left font-semibold text-foreground",
                          p.popular && "text-primary"
                        )}
                      >
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {compare.map((row) => (
                    <tr key={row.label} className="border-b last:border-b-0">
                      <td className="px-4 py-3 text-muted-foreground">{row.label}</td>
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
