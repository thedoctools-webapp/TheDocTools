import MarketingPage from "@/components/marketing/MarketingPage";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, PlayCircle } from "lucide-react";

const tutorials = [
  { title: "Merging multiple PDFs in under 30 seconds", category: "PDF", duration: "2 min" },
  { title: "Removing image backgrounds with one click", category: "Image", duration: "1 min" },
  { title: "Formatting messy JSON the right way", category: "Developer", duration: "3 min" },
  { title: "Compressing PDFs without losing text quality", category: "PDF", duration: "4 min" },
  { title: "Batch converting HEIC photos to JPG", category: "Image", duration: "2 min" },
  { title: "Generating secure passwords for any service", category: "Security", duration: "1 min" },
];

export default function Tutorials() {
  return (
    <MarketingPage
      title="Tutorials | DocTools"
      description="Step-by-step tutorials for the most popular DocTools workflows."
      eyebrow="Learn"
      heading="Tutorials and guides"
      subheading="Short, focused walkthroughs of the workflows people use the most."
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tutorials.map((t) => (
          <Card key={t.title} className="group cursor-pointer border-border/60 transition-colors hover:border-primary/40">
            <CardContent className="p-5">
              <div className="mb-4 flex aspect-video items-center justify-center rounded-lg bg-muted">
                <PlayCircle className="h-10 w-10 text-muted-foreground transition-transform group-hover:scale-110" />
              </div>
              <Badge variant="secondary">{t.category}</Badge>
              <h3 className="mt-3 font-semibold leading-snug">{t.title}</h3>
              <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                <span>{t.duration}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </MarketingPage>
  );
}
