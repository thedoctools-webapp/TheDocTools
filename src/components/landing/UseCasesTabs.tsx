import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

const groups = {
  students: {
    label: "Students",
    items: [
      { title: "Convert PDF to Word", href: "/pdf-to-word" },
      { title: "Compress PDF", href: "/compress-pdf" },
      { title: "Word counter", href: "/word-counter" },
      { title: "Reading time calculator", href: "/text/reading-time-calculator" },
    ],
  },
  developers: {
    label: "Developers",
    items: [
      { title: "JSON formatter", href: "/json-formatter" },
      { title: "Base64 encoder", href: "/base64-encoder" },
      { title: "Regex tester", href: "/regex-tester" },
      { title: "JWT decoder", href: "/jwt-decoder" },
    ],
  },
  designers: {
    label: "Designers",
    items: [
      { title: "Remove background", href: "/remove-background" },
      { title: "Image converter", href: "/image-converter" },
      { title: "CSS gradient generator", href: "/css-gradient-generator" },
      { title: "Color picker", href: "/color-picker" },
    ],
  },
  marketers: {
    label: "Marketers",
    items: [
      { title: "QR code generator", href: "/qr-code-generator" },
      { title: "UTM builder", href: "/utm-builder" },
      { title: "Meta tag analyzer", href: "/seo/meta-tag-analyzer" },
      { title: "SERP preview", href: "/seo/serp-preview" },
    ],
  },
};

const UseCasesTabs = () => (
  <section className="py-20">
    <div className="container max-w-5xl">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">Built for every workflow</h2>
        <p className="mt-3 text-muted-foreground">Curated tool sets for the work you actually do.</p>
      </div>
      <Tabs defaultValue="students" className="mt-10">
        <TabsList className="mx-auto flex h-auto w-fit flex-wrap justify-center gap-1 bg-muted/50 p-1">
          {Object.entries(groups).map(([k, v]) => (
            <TabsTrigger key={k} value={k} className="rounded-md px-4 py-2 text-sm">
              {v.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {Object.entries(groups).map(([k, v]) => (
          <TabsContent key={k} value={k} className="mt-8">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {v.items.map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  className="group flex items-center justify-between rounded-xl border bg-card px-4 py-3.5 text-sm font-medium text-foreground transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                >
                  <span className="truncate">{item.title}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/40 transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              ))}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  </section>
);

export default UseCasesTabs;
