import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Cpu,
  Lock,
  Eye,
  FileWarning,
  Mail,
  Server,
  ArrowRight,
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { SITE_ORIGIN } from "@/lib/seoConfig";

const pillars = [
  {
    icon: Cpu,
    title: "Files never leave your device",
    body: "Every conversion, edit, and export runs inside your browser using WebAssembly and native browser APIs. Your files are never uploaded to a DocTools server for processing.",
  },
  {
    icon: Lock,
    title: "No file storage on our servers",
    body: "Because processing is local, we have no file storage system to breach. There is no bucket of your PDFs sitting on our infrastructure.",
  },
  {
    icon: Eye,
    title: "Minimal account data",
    body: "If you create an account, we store only the fields needed to sign you in and personalize the app: email, name, avatar URL, and role. Nothing else.",
  },
  {
    icon: ShieldCheck,
    title: "Encryption in transit",
    body: "All traffic to DocTools is served over HTTPS/TLS 1.2+. Static assets are delivered via a global CDN with automatic certificate management.",
  },
];

const subprocessors = [
  { name: "Supabase", role: "Managed authentication and database for signed-in features", region: "US" },
  { name: "Cloudflare / Lovable hosting", role: "Static asset hosting and CDN", region: "Global" },
  { name: "Google Fonts", role: "Web font delivery (Space Grotesk, Inter)", region: "Global" },
];

const dataItems = [
  { label: "Account data", value: "Email, display name, avatar URL, role" },
  { label: "Product analytics", value: "Aggregated page views and tool usage counts, no file contents" },
  { label: "Files you process", value: "Never sent to our servers | processed entirely in your browser" },
  { label: "History", value: "Stored locally in your browser (IndexedDB), never synced" },
];

const faqs = [
  {
    q: "Where are my files processed?",
    a: "Inside your browser. The tool code is downloaded to your device, runs against your file in memory, and produces the result locally. Open your browser DevTools Network tab during a run to verify no file uploads occur.",
  },
  {
    q: "Do you retain files or file contents?",
    a: "No. We never receive your files, so there is nothing to retain.",
  },
  {
    q: "Do you sell or share personal data?",
    a: "No. See our Privacy Policy for the full list of what we collect and why.",
  },
  {
    q: "Are you SOC 2 or ISO 27001 certified?",
    a: "DocTools is not currently pursuing SOC 2 or ISO 27001 certification. If you are evaluating DocTools for an enterprise deployment that requires a specific certification, contact us so we can share our current controls and roadmap.",
  },
  {
    q: "Do you support SSO, SCIM, or audit logs?",
    a: "Not yet on the public plans. These are on our enterprise roadmap. Reach out via the contact link below if you need them.",
  },
  {
    q: "How do I report a security issue?",
    a: "Email security@doctools.app with steps to reproduce. We acknowledge reports within 3 business days.",
  },
];

const Trust = () => {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead
        title="Trust & Security | DocTools"
        description="How DocTools handles your files and data: local-first processing, minimal account data, and transparent subprocessors."
        canonical={`${SITE_ORIGIN}/trust`}
      />
      <Header />
      <main id="main" className="flex-1">
        <section className="container max-w-4xl py-12">
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <span className="mx-1.5">/</span>
            <span className="text-foreground">Trust</span>
          </nav>

          <header className="mb-10 max-w-2xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-role-document" aria-hidden="true" />
              Local-first by design
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              Trust & Security
            </h1>
            <p className="mt-3 text-lg text-muted-foreground">
              This page explains how DocTools handles your files and data. It is maintained by the DocTools team and reflects the product as it is today. Not an independent certification.
            </p>
          </header>

          {/* Pillars */}
          <section aria-labelledby="pillars" className="mb-14">
            <h2 id="pillars" className="sr-only">Security pillars</h2>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {pillars.map((p) => {
                const Icon = p.icon;
                return (
                  <li
                    key={p.title}
                    className="rounded-2xl border bg-card p-5"
                  >
                    <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
                    <h3 className="mt-3 font-display text-base font-semibold text-foreground">{p.title}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">{p.body}</p>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Data we handle */}
          <section aria-labelledby="data" className="mb-14">
            <h2 id="data" className="font-display text-2xl font-semibold text-foreground">
              Data we handle
            </h2>
            <p className="mt-2 text-muted-foreground">
              Straightforward inventory of every category of data DocTools sees.
            </p>
            <dl className="mt-5 divide-y rounded-2xl border bg-card">
              {dataItems.map((d) => (
                <div key={d.label} className="grid grid-cols-1 gap-1 p-4 sm:grid-cols-3 sm:items-baseline">
                  <dt className="text-sm font-semibold text-foreground">{d.label}</dt>
                  <dd className="text-sm text-muted-foreground sm:col-span-2">{d.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Subprocessors */}
          <section aria-labelledby="subprocessors" className="mb-14">
            <h2 id="subprocessors" className="font-display text-2xl font-semibold text-foreground">
              Subprocessors
            </h2>
            <p className="mt-2 text-muted-foreground">
              Third-party services DocTools uses to operate the platform. None of them ever receive files you process in the app.
            </p>
            <div className="mt-5 overflow-hidden rounded-2xl border bg-card">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Provider</th>
                    <th scope="col" className="px-4 py-3 font-medium">Purpose</th>
                    <th scope="col" className="px-4 py-3 font-medium">Region</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {subprocessors.map((s) => (
                    <tr key={s.name}>
                      <td className="px-4 py-3 font-medium text-foreground">
                        <span className="inline-flex items-center gap-2">
                          <Server className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                          {s.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{s.role}</td>
                      <td className="px-4 py-3 text-muted-foreground">{s.region}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* FAQ */}
          <section aria-labelledby="faq" className="mb-14">
            <h2 id="faq" className="font-display text-2xl font-semibold text-foreground">
              Frequently asked questions
            </h2>
            <div className="mt-5 space-y-3">
              {faqs.map((f) => (
                <details key={f.q} className="group rounded-xl border bg-card p-4 open:bg-muted/20">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
                  </summary>
                  <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          {/* Report */}
          <section
            aria-labelledby="report"
            className="rounded-2xl border bg-card p-6 sm:p-8"
          >
            <div className="flex items-start gap-4">
              <FileWarning className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 id="report" className="font-display text-xl font-semibold text-foreground">
                  Report a security issue
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Found a vulnerability? We appreciate responsible disclosure and will acknowledge every valid report within 3 business days.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button asChild size="sm" className="gap-2">
                    <a href="mailto:security@doctools.app">
                      <Mail className="h-4 w-4" /> security@doctools.app
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/privacy">Read the Privacy Policy</Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <a href="/.well-known/security.txt" target="_blank" rel="noopener noreferrer">security.txt</a>
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <a href="/.well-known/trust.json" target="_blank" rel="noopener noreferrer">trust.json</a>
                  </Button>
                </div>
              </div>
            </div>
          </section>

          <p className="mt-10 text-xs text-muted-foreground">
            Last updated {new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" })}. Substantive changes are published in the Changelog.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default Trust;
