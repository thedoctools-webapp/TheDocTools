import MarketingPage from "@/components/marketing/MarketingPage";

export default function Cookies() {
  return (
    <MarketingPage
      title="Cookie Policy | DocTools"
      description="How DocTools uses cookies and similar technologies."
      eyebrow="Legal"
      heading="Cookie policy"
      subheading="Last updated: June 1, 2026"
    >
      <article className="prose prose-neutral max-w-none dark:prose-invert">
        <h2>What are cookies</h2>
        <p>Cookies are small text files stored in your browser. We use them to keep you signed in and remember your preferences.</p>

        <h2>Cookies we use</h2>
        <ul>
          <li><strong>Essential cookies</strong> | required for authentication and session management.</li>
          <li><strong>Preference cookies</strong> | remember your theme, language and dismissed banners.</li>
          <li><strong>Analytics cookies</strong> | privacy-respecting, aggregate usage stats. No personal data.</li>
        </ul>

        <h2>Managing cookies</h2>
        <p>You can clear or block cookies in your browser settings at any time. Some features may stop working without essential cookies.</p>

        <h2>Contact</h2>
        <p>Questions? Email <a href="mailto:privacy@doctools.app">privacy@doctools.app</a>.</p>
      </article>
    </MarketingPage>
  );
}
