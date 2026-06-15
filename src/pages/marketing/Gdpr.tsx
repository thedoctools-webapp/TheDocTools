import MarketingPage from "@/components/marketing/MarketingPage";

export default function Gdpr() {
  return (
    <MarketingPage
      title="GDPR | DocTools"
      description="DocTools is GDPR-compliant by design. Learn how we handle EU and UK personal data."
      eyebrow="Legal"
      heading="GDPR compliance"
      subheading="DocTools is built so that your files stay on your device. That makes GDPR straightforward."
    >
      <article className="prose prose-neutral max-w-none dark:prose-invert">
        <h2>Data controller</h2>
        <p>DocTools is the data controller for account data (email, preferences). We do not process the contents of your files.</p>

        <h2>Your rights under GDPR</h2>
        <ul>
          <li>Right of access</li>
          <li>Right to rectification</li>
          <li>Right to erasure (right to be forgotten)</li>
          <li>Right to data portability</li>
          <li>Right to object</li>
        </ul>

        <h2>Data processing agreement</h2>
        <p>Enterprise customers can request a signed DPA by emailing <a href="mailto:legal@doctools.app">legal@doctools.app</a>.</p>

        <h2>International transfers</h2>
        <p>Account data is stored in EU regions where possible. We rely on Standard Contractual Clauses for any necessary transfers.</p>

        <h2>Contact</h2>
        <p>Email our DPO at <a href="mailto:dpo@doctools.app">dpo@doctools.app</a>.</p>
      </article>
    </MarketingPage>
  );
}
