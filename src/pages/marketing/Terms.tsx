import MarketingPage from "@/components/marketing/MarketingPage";

export default function Terms() {
  return (
    <MarketingPage
      title="Terms of Service | DocTools"
      description="The terms governing your use of DocTools."
      eyebrow="Legal"
      heading="Terms of service"
      subheading="Last updated: June 1, 2026"
    >
      <article className="prose prose-neutral max-w-none dark:prose-invert">
        <h2>Acceptance</h2>
        <p>By using DocTools you agree to these terms. If you do not agree, please do not use the service.</p>

        <h2>Use of the service</h2>
        <p>You may use DocTools for any lawful purpose. You may not use it to process content that is illegal, infringing, or harmful.</p>

        <h2>Accounts</h2>
        <p>You are responsible for activity on your account and for keeping your credentials secure.</p>

        <h2>Intellectual property</h2>
        <p>DocTools owns the service and its associated trademarks. You retain all rights to the files you process.</p>

        <h2>Disclaimer</h2>
        <p>The service is provided "as is" without warranties of any kind. We are not liable for any loss or damage arising from your use of the service.</p>

        <h2>Termination</h2>
        <p>We may suspend or terminate accounts that violate these terms.</p>

        <h2>Changes</h2>
        <p>We may update these terms occasionally. We will notify users of material changes.</p>

        <h2>Contact</h2>
        <p>Questions? Email <a href="mailto:legal@doctools.app">legal@doctools.app</a>.</p>
      </article>
    </MarketingPage>
  );
}
