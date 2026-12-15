import { ENTERPRISE_CONTACT_PATH } from "@/lib/paidPlans";
import { Link } from "react-router-dom";
import { FileText, Mail, ShieldCheck } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";

/**
 * Data Processing Addendum landing page. This is app-owned editable content
 * maintained by the DocTools team. It describes the standard DPA on offer
 * and how enterprise customers request an executed copy. It is not a
 * substitute for legal review.
 */
export default function Dpa() {
  return (
    <div className="bg-background min-h-dvh">
      <SEOHead
        title="Data Processing Addendum (DPA) | DocTools"
        description="Request the DocTools Data Processing Addendum for GDPR and UK GDPR compliance. Standard Contractual Clauses included; enterprise plans support execution and subprocessor notifications."
        canonical="https://thedoctools.lovable.app/dpa"
      />
      <Header />
      <main id="main" className="container mx-auto max-w-3xl px-4 py-16">
        <div className="mb-10 flex items-center gap-3">
          <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-lg">
            <FileText className="size-5" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Data Processing Addendum</h1>
            <p className="text-muted-foreground text-sm">
              For customers who need a signed DPA to satisfy GDPR, UK GDPR, or internal procurement.
            </p>
          </div>
        </div>

        <section className="prose prose-invert max-w-none">
          <p>
            This page is maintained by DocTools to summarize how we handle personal data on behalf
            of business customers. It describes the app owner's standard commitments and is not a
            certification.
          </p>

          <h2>What the DPA covers</h2>
          <ul>
            <li>DocTools acts as the data processor for account data you provide.</li>
            <li>You remain the data controller for any files you or your users process.</li>
            <li>
              File contents are processed inside the end user's browser and are not transmitted to
              DocTools servers.
            </li>
            <li>
              Standard Contractual Clauses (2021/914) apply to any cross-border transfer of account
              data.
            </li>
          </ul>

          <h2>Subprocessors</h2>
          <p>
            The current subprocessor list is published on the{" "}
            <Link to="/trust" className="text-primary hover:underline">
              Trust page
            </Link>
            . Enterprise plans include email notification when we add a subprocessor.
          </p>

          <h2>Shared responsibility</h2>
          <p>
            DocTools provides the platform controls: encryption in transit, row-level security,
            audit logging, HMAC-signed webhooks, and access management. Customers configure their
            own workspace roles, SSO, retention, and API-key hygiene.
          </p>

          <h2>Requesting an executed DPA</h2>
          <p>
            Enterprise customers can request a countersigned DPA as part of the standard order
            form. Contact us with your legal entity name, jurisdiction, and desired effective date.
          </p>
        </section>

        <div className="border-border/60 mt-10 flex flex-wrap items-center gap-3 rounded-lg border p-6">
          <ShieldCheck className="text-primary size-5" />
          <p className="text-sm">Need enterprise legal review, SSO, or an audit letter?</p>
          <Button asChild size="sm" className="ml-auto">
            <Link to={ENTERPRISE_CONTACT_PATH}>
              <Mail className="mr-2 size-4" /> Request enterprise quote
            </Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
