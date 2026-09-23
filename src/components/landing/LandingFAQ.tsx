import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import SEOHead from "@/components/SEOHead";

// Exported so JSON-LD structured data on Index and this component stay in sync.
export const landingFaqs = [
  { q: "Is DocTools really free?", a: "Yes. Every tool is free with no usage limits. We may add optional paid plans in the future for advanced features, but the core toolset will always stay free." },
  { q: "Are my files safe?", a: "Files never leave your device. All processing happens locally in your browser, so your data stays private by default." },
  { q: "Do I need to create an account?", a: "No account is required to use any tool. An account just lets you save favorites, sync history and access dashboards across devices." },
  { q: "Does it work on mobile?", a: "Yes. Every tool is designed to be fully responsive and works on iOS Safari, Android Chrome and any modern mobile browser." },
  { q: "Can I use DocTools at work?", a: "Absolutely. Tools work offline once loaded and are safe for sensitive documents because nothing is uploaded to a server." },
  { q: "How many tools are available?", a: "The catalogue covers PDF, image, developer, productivity and data tools, and the live count is shown at the top of the home page. New tools are added every week." },
];

const LandingFAQ = () => (
  <section className="border-y bg-muted/30 py-20">
    <div className="container max-w-3xl">
      <div className="text-center">
        <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">Frequently asked questions</h2>
        <p className="mt-3 text-muted-foreground">Everything you need to know about DocTools.</p>
      </div>
      <Accordion type="single" collapsible className="mt-10">
        {landingFaqs.map((f, i) => (
          <AccordionItem key={i} value={`q-${i}`} className="border-b">
            <AccordionTrigger className="text-left text-base font-medium">{f.q}</AccordionTrigger>
            <AccordionContent className="text-sm text-muted-foreground">{f.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  </section>
);

export default LandingFAQ;
