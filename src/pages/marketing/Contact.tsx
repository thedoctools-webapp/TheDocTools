import { useState } from "react";
import MarketingPage from "@/components/marketing/MarketingPage";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Mail, MessageCircle, LifeBuoy } from "lucide-react";
import { toast } from "sonner";

const channels = [
  { icon: Mail, title: "Email", desc: "We reply within one business day.", value: "hello@doctools.app" },
  { icon: LifeBuoy, title: "Support", desc: "Tool issues, bug reports, account help.", value: "support@doctools.app" },
  { icon: MessageCircle, title: "Press & partnerships", desc: "Stories, integrations, collaborations.", value: "press@doctools.app" },
];

export default function Contact() {
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      toast.success("Message sent. We will get back to you soon.");
      (e.target as HTMLFormElement).reset();
    }, 600);
  };

  return (
    <MarketingPage
      title="Contact | DocTools"
      description="Get in touch with the DocTools team. Support, partnerships, press and feedback."
      eyebrow="Contact"
      heading="We would love to hear from you."
      subheading="Questions, ideas, bug reports or partnership requests | pick a channel below or send us a message."
    >
      <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
        <div className="space-y-4">
          {channels.map((c) => (
            <Card key={c.title} className="border-border/60">
              <CardContent className="flex items-start gap-4 p-5">
                <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <c.icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold">{c.title}</h3>
                  <p className="text-sm text-muted-foreground">{c.desc}</p>
                  <a href={`mailto:${c.value}`} className="mt-1 inline-block text-sm font-medium text-primary hover:underline">
                    {c.value}
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <form onSubmit={handleSubmit} className="rounded-2xl border bg-card p-6 md:p-8">
          <h2 className="font-display text-xl font-semibold">Send us a message</h2>
          <div className="mt-5 grid grid-cols-1 gap-4">
            <div>
              <Label htmlFor="name">Name</Label>
              <Input id="name" required className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="message">Message</Label>
              <Textarea id="message" rows={5} required className="mt-1.5" />
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Sending..." : "Send message"}
            </Button>
          </div>
        </form>
      </div>
    </MarketingPage>
  );
}
