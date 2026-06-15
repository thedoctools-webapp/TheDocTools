import MarketingPage from "@/components/marketing/MarketingPage";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Github, Twitter, MessageCircle, Users } from "lucide-react";

const channels = [
  { icon: Github, title: "GitHub Discussions", desc: "Feature requests, bug reports, technical chat.", cta: "Open GitHub", href: "https://github.com" },
  { icon: Twitter, title: "Twitter", desc: "Updates, tips and behind the scenes.", cta: "Follow", href: "https://twitter.com" },
  { icon: MessageCircle, title: "Discord", desc: "Live community help and casual conversation.", cta: "Join Discord", href: "#" },
  { icon: Users, title: "User stories", desc: "Share how you use DocTools at work.", cta: "Submit a story", href: "/contact" },
];

export default function Community() {
  return (
    <MarketingPage
      title="Community | DocTools"
      description="Join the DocTools community on GitHub, Twitter and Discord."
      eyebrow="Community"
      heading="Join the conversation"
      subheading="Connect with thousands of professionals using DocTools every day."
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {channels.map((c) => (
          <Card key={c.title} className="border-border/60">
            <CardContent className="flex flex-col items-start gap-4 p-6">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <c.icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold">{c.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{c.desc}</p>
              </div>
              <Button asChild variant="outline" size="sm">
                <a href={c.href} target="_blank" rel="noreferrer">{c.cta}</a>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </MarketingPage>
  );
}
