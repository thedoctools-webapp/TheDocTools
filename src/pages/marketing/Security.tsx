import MarketingPage from "@/components/marketing/MarketingPage";
import { Card, CardContent } from "@/components/ui/card";
import { Lock, ShieldCheck, ServerOff, FileCheck } from "lucide-react";

const pillars = [
  { icon: ServerOff, title: "Zero server processing", desc: "All file operations run in your browser. There is no upload pipeline to compromise." },
  { icon: Lock, title: "TLS everywhere", desc: "The web app is served over HTTPS with HSTS and modern cipher suites." },
  { icon: ShieldCheck, title: "Strict CSP", desc: "Content Security Policy blocks third-party scripts and inline injection." },
  { icon: FileCheck, title: "Audited dependencies", desc: "Automated dependency scanning and regular security reviews." },
];

export default function Security() {
  return (
    <MarketingPage
      title="Security | DocTools"
      description="How DocTools secures the web app and protects your files."
      eyebrow="Trust"
      heading="Security at DocTools"
      subheading="The most secure file is one you never upload. Here is how we protect everything else."
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {pillars.map((p) => (
          <Card key={p.title} className="border-border/60">
            <CardContent className="p-6">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <p.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-3 font-display text-lg font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <h2 className="mt-12 font-display text-2xl font-semibold">Responsible disclosure</h2>
      <p className="mt-2 text-muted-foreground">
        If you believe you have found a security vulnerability, please email <a href="mailto:security@doctools.app" className="text-primary hover:underline">security@doctools.app</a>. We respond within one business day and credit reporters in our changelog.
      </p>
    </MarketingPage>
  );
}
