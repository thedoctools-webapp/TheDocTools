import MarketingPage from "@/components/marketing/MarketingPage";
import { Card, CardContent } from "@/components/ui/card";
import { Shield, Zap, Heart, Globe } from "lucide-react";

const values = [
  { icon: Shield, title: "Privacy by default", desc: "Every tool runs in your browser. Your files never leave your device." },
  { icon: Zap, title: "Built for speed", desc: "No queues, no servers. Process documents instantly, even offline." },
  { icon: Heart, title: "Free for everyone", desc: "No signup walls or hidden quotas on the core tools. Forever." },
  { icon: Globe, title: "Open and accessible", desc: "Works on any device, any OS, any browser. No installs required." },
];

export default function About() {
  return (
    <MarketingPage
      title="About | DocTools"
      description="DocTools is a privacy-first suite of 380+ browser-based document, image and developer tools. Learn about our mission."
      eyebrow="Our story"
      heading="Tools that respect your time and your files."
      subheading="DocTools started with one rule: never upload a user's file to do something a browser can do for free. Today we ship 380+ tools used by professionals across the web."
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {values.map((v) => (
          <Card key={v.title} className="border-border/60">
            <CardContent className="p-6">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <v.icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-semibold">{v.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{v.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="mt-12 rounded-2xl border bg-muted/30 p-8 md:p-12">
        <h2 className="font-display text-2xl font-bold">Our mission</h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          The web is full of document tools that ask you to upload sensitive files to anonymous servers, watch ads, sign in, or pay for what should be free. We think that is broken. DocTools rebuilds those workflows as fast, beautiful tools that run entirely on your device.
        </p>
      </div>
    </MarketingPage>
  );
}
