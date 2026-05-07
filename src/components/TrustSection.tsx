import { Zap, Shield, Layers, Sparkles } from "lucide-react";

const features = [
  { icon: Zap, title: "Fast processing", desc: "Instant results in your browser." },
  { icon: Shield, title: "Secure & private", desc: "Files never leave your device." },
  { icon: Layers, title: "Batch processing", desc: "Handle multiple files at once." },
  { icon: Sparkles, title: "Smart utilities", desc: "Intelligent automation built in." },
];

const TrustSection = () => (
  <section className="py-20 border-t">
    <div className="container max-w-6xl">
      <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
        {features.map((f) => (
          <div key={f.title} className="flex flex-col items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <f.icon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-foreground">{f.title}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">{f.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export default TrustSection;
