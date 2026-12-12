import MarketingPage from "@/components/marketing/MarketingPage";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Book, MessageCircle, Mail } from "lucide-react";
import { outsideServicesSentence } from "@/tools/registry";

const faqs = [
  { q: "Are my files uploaded to your servers?", a: "No. Every tool runs entirely in your browser using WebAssembly and the File System Access API. Your files never leave your device. " + outsideServicesSentence() },
  { q: "Is DocTools really free?", a: "Yes. All 350+ tools are free with no signup. We may introduce optional paid features in the future, but the core toolkit will always be free." },
  { q: "What is the maximum file size?", a: "There is no fixed limit. Performance depends on your device memory. Most tools handle files up to several GB on a modern laptop." },
  { q: "Do the tools work offline?", a: "Opening DocTools needs a connection. Once a tool is open, your files are processed on your device and are not sent anywhere, so a slow connection does not hold the work up." },
  { q: "Can I use DocTools at work?", a: "Yes. Because nothing leaves your browser, DocTools is safe for confidential and regulated work. See our security page for details." },
  { q: "Which browsers are supported?", a: "DocTools works on all modern browsers: Chrome, Edge, Firefox, Safari and Brave. Some advanced features require a Chromium-based browser." },
];

const quick = [
  { icon: Book, title: "Documentation", desc: "Guides for every tool", to: "/docs" },
  { icon: MessageCircle, title: "Community", desc: "Ask other users", to: "/community" },
  { icon: Mail, title: "Email support", desc: "support@doctools.app", to: "/contact" },
];

export default function Help() {
  return (
    <MarketingPage
      title="Help Center | DocTools"
      description="Answers to common DocTools questions, support resources and contact channels."
      eyebrow="Help center"
      heading="How can we help?"
      subheading="Browse common questions or reach the team directly."
    >
      <div className="mb-12 grid grid-cols-1 gap-4 md:grid-cols-3">
        {quick.map((q) => (
          <Link key={q.title} to={q.to}>
            <Card className="border-border/60 transition-colors hover:border-primary/40">
              <CardContent className="p-5">
                <q.icon className="h-5 w-5 text-primary" />
                <h3 className="mt-3 font-semibold">{q.title}</h3>
                <p className="text-sm text-muted-foreground">{q.desc}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <h2 className="font-display text-2xl font-semibold">Frequently asked questions</h2>
      <Accordion type="single" collapsible className="mt-4">
        {faqs.map((f, i) => (
          <AccordionItem key={i} value={`q-${i}`}>
            <AccordionTrigger className="text-left">{f.q}</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </MarketingPage>
  );
}
