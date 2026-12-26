/**
 * Title, description and heading of the information pages. Kept free of
 * catalogue imports so these pages stay light; src/seo/pageHead.ts adds them
 * to the build-time copies.
 */
export interface InfoPage {
  title: string;
  description: string;
  h1: string;
}

/** Information pages: the page reads its title, description and heading from here. */
export const INFO_PAGES: Record<string, InfoPage> = {
  "/about": { title: "About | DocTools", description: "DocTools is a privacy-first suite of 350+ browser-based document, image and developer tools. Learn about our mission.", h1: "Tools that respect your time and your files." },
  "/contact": { title: "Contact | DocTools", description: "Get in touch with the DocTools team. Support, partnerships, press and feedback.", h1: "We would love to hear from you." },
  "/careers": { title: "Careers | DocTools", description: "Help us build the world's most trusted browser-based toolkit. Open roles at DocTools.", h1: "Build the open web with us" },
  "/changelog": { title: "Changelog | DocTools", description: "New tools, improvements and fixes shipped to DocTools. Stay up to date with the latest releases.", h1: "Changelog" },
  "/roadmap": { title: "Roadmap | DocTools", description: "See what we are building next at DocTools. Public roadmap with now, next and later lanes.", h1: "What we are building." },
  "/help": { title: "Help Center | DocTools", description: "Answers to common DocTools questions, support resources and contact channels.", h1: "How can we help?" },
  "/privacy": { title: "Privacy Policy | DocTools", description: "How DocTools handles your data. Spoiler: your files never leave your device.", h1: "Privacy policy" },
  "/terms": { title: "Terms of Service | DocTools", description: "The terms governing your use of DocTools.", h1: "Terms of service" },
  "/licences": { title: "Open-source Licences | DocTools", description: "The open-source libraries DocTools ships, with each version, licence, licence text and source link.", h1: "Open-source licences" },
  "/cookies": { title: "Cookie Policy | DocTools", description: "How DocTools uses cookies and similar technologies.", h1: "Cookie policy" },
  "/gdpr": { title: "GDPR | DocTools", description: "DocTools is GDPR-compliant by design. Learn how we handle EU and UK personal data.", h1: "GDPR compliance" },
  "/security": { title: "Security | DocTools", description: "How DocTools secures the web app and protects your files.", h1: "Security at DocTools" },
  "/dpa": { title: "Data Processing Addendum (DPA) | DocTools", description: "Request the DocTools Data Processing Addendum for GDPR and UK GDPR compliance. Standard Contractual Clauses included; enterprise plans support execution and subprocessor notifications.", h1: "Data Processing Addendum" },
  "/trust": { title: "Trust & Security | DocTools", description: "How DocTools handles your files and data: local-first processing, minimal account data, and transparent subprocessors.", h1: "Trust & Security" },
  "/developers/api": { title: "Developer portal | DocTools", description: "Automate DocTools with our REST API. API key issuance is being rebuilt as part of the new enterprise platform.", h1: "Developer portal" },
  "/embed": { title: "Embed DocTools | Widget Documentation", description: "Drop any DocTools utility into your own site with a single script tag. Configure the tool, theme, and height.", h1: "Embed Widget" },
};

/** Props for a page built on MarketingPage. */
export const infoPageProps = (path: string) => {
  const p = INFO_PAGES[path];
  return { title: p.title, description: p.description, heading: p.h1 };
};
