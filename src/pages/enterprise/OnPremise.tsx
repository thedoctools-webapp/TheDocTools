// D+365 | On-premise / private-cloud tier marketing page.
import { ENTERPRISE_CONTACT_PATH } from "@/lib/paidPlans";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Shield, Server, Lock, Building2, Check, ArrowRight } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const tiers = [
  {
    name: "Private cloud",
    icon: Server,
    desc: "Single-tenant deployment on our infrastructure. Isolated database, dedicated domain, per-region residency.",
    features: [
      "EU, US or APAC data residency",
      "99.95% SLA with dedicated support",
      "SSO/SAML, SCIM, audit-log export",
      "Custom domain + your branding",
      "Quarterly security review",
    ],
  },
  {
    name: "On-premise",
    icon: Building2,
    desc: "Deploy DocTools inside your own VPC or datacenter. Air-gapped supported. Your infra, our stack.",
    features: [
      "Docker + Helm chart delivery",
      "Air-gapped install supported",
      "BYO identity provider (SAML/OIDC/LDAP)",
      "Signed release artifacts + SBOM",
      "Named solutions engineer",
    ],
  },
];

const guarantees = [
  { icon: Shield, title: "Zero data egress", body: "Files never leave your perimeter. All 350+ tools run in the browser or your own workers." },
  { icon: Lock, title: "Compliance-ready", body: "SOC 2, GDPR, HIPAA and ISO 27001 controls mapped. DPA + subprocessor list on request." },
];

export default function OnPremise() {
  return (
    <div className="min-h-dvh bg-background">
      <Helmet>
        <title>On-premise & private cloud | DocTools for enterprise</title>
        <meta
          name="description"
          content="Deploy DocTools in your own VPC or on our single-tenant private cloud. SSO, audit log, EU/US/APAC data residency, air-gapped install."
        />
      </Helmet>
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-16">
        <div className="mb-12 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
            <Building2 className="h-3.5 w-3.5" /> Enterprise deployment
          </div>
          <h1 className="mb-4 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Your infra. Your rules. Our tools.
          </h1>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
            Run DocTools inside your own network or on a dedicated single-tenant cloud. Everything stays where your policies say it should.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild size="lg">
              <Link to={ENTERPRISE_CONTACT_PATH}>Request a quote <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/trust">Security & trust</Link>
            </Button>
          </div>
        </div>

        <div className="mb-12 grid gap-6 md:grid-cols-2">
          {tiers.map((t) => (
            <Card key={t.name} className="p-6">
              <div className="mb-3 flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <t.icon className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-semibold text-foreground">{t.name}</h2>
              </div>
              <p className="mb-4 text-sm text-muted-foreground">{t.desc}</p>
              <ul className="space-y-2">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span className="text-foreground">{f}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>

        <div className="mb-12 grid gap-4 md:grid-cols-2">
          {guarantees.map((g) => (
            <div key={g.title} className="rounded-2xl border bg-card p-5">
              <g.icon className="mb-2 h-5 w-5 text-primary" />
              <div className="mb-1 font-semibold text-foreground">{g.title}</div>
              <p className="text-sm text-muted-foreground">{g.body}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border bg-card p-8 text-center">
          <h3 className="mb-2 text-xl font-semibold text-foreground">Ready to deploy?</h3>
          <p className="mb-4 text-sm text-muted-foreground">
            Tell us about your environment. We reply within one business day with pricing and a rollout plan.
          </p>
          <Button asChild>
            <Link to={ENTERPRISE_CONTACT_PATH}>Get a quote</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
