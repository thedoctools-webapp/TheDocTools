import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

interface FAQSectionProps {
  toolName?: string;
  customFaqs?: { q: string; a: string }[];
}

const FAQSection = ({ toolName = "this tool", customFaqs }: FAQSectionProps) => {
  const defaultFaqs = [
    { q: `Is ${toolName} free to use?`, a: `Yes, ${toolName} is completely free. No registration or payment required.` },
    { q: "Are my uploaded files secure?", a: "Absolutely. All files are processed directly in your browser. Nothing is uploaded to any server." },
    { q: "What file formats are supported?", a: "The supported formats are listed on the upload area. We support all common document and image formats." },
    { q: "Does it work on mobile devices?", a: "Yes, all tools work on mobile browsers including iOS Safari and Android Chrome." },
    { q: "Is there a file size limit?", a: "Most tools support files up to 100MB. Processing happens locally so larger files may take more time." },
  ];

  const faqs = customFaqs || defaultFaqs;

  return (
    <div className="mt-12 border-t pt-10">
      <h2 className="font-display text-xl font-bold text-foreground mb-4">Frequently Asked Questions</h2>
      <Accordion type="single" collapsible className="w-full">
        {faqs.map((faq, i) => (
          <AccordionItem key={i} value={`faq-${i}`}>
            <AccordionTrigger className="text-sm text-left">{faq.q}</AccordionTrigger>
            <AccordionContent className="text-sm text-muted-foreground">{faq.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
};

export default FAQSection;
