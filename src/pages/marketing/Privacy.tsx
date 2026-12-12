import MarketingPage from "@/components/marketing/MarketingPage";
import { outsideServicesSentence } from "@/tools/registry";

export default function Privacy() {
  return (
    <MarketingPage
      title="Privacy Policy | DocTools"
      description="How DocTools handles your data. Spoiler: your files never leave your device."
      eyebrow="Legal"
      heading="Privacy policy"
      subheading="Last updated: June 1, 2026"
    >
      <article className="prose prose-neutral max-w-none dark:prose-invert">
        <h2>Summary</h2>
        <p>
          DocTools is designed so that your files never leave your device. Every tool runs locally in your browser. We do not upload, store, or process the contents of your documents on our servers.
        </p>
        <p>{outsideServicesSentence()} DocTools itself receives none of that content.</p>

        <h2>What we collect</h2>
        <ul>
          <li><strong>Account data</strong> (if you sign up): email address and authentication metadata.</li>
          <li><strong>Usage analytics</strong>: aggregate, anonymized counts of tool usage. No file contents, no identifiers.</li>
          <li><strong>Support communications</strong>: messages you send us via email or forms.</li>
        </ul>

        <h2>What we do not collect</h2>
        <ul>
          <li>The contents of files you process with our tools.</li>
          <li>Your file names, sizes, or metadata.</li>
          <li>Cross-site tracking or advertising identifiers.</li>
        </ul>

        <h2>Cookies</h2>
        <p>We use a small number of first-party cookies for authentication and user preferences. See our <a href="/cookies">Cookie Policy</a> for details.</p>

        <h2>Third parties</h2>
        <p>We use privacy-respecting services for hosting, authentication and analytics. We never sell your data.</p>

        <h2>Your rights</h2>
        <p>You may export or delete your account data at any time from your dashboard, or by emailing <a href="mailto:privacy@doctools.app">privacy@doctools.app</a>.</p>

        <h2>Contact</h2>
        <p>Questions? Reach us at <a href="mailto:privacy@doctools.app">privacy@doctools.app</a>.</p>
      </article>
    </MarketingPage>
  );
}
