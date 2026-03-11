import { Shield, Trash2, Lock, Zap } from "lucide-react";

const features = [
  { icon: Lock, title: "Secure encrypted uploads", desc: "Your files are transferred using 256-bit SSL encryption." },
  { icon: Trash2, title: "Auto-deleted after processing", desc: "Files are automatically removed from our servers within 2 hours." },
  { icon: Shield, title: "No permanent storage", desc: "We never store or share your documents. Your privacy comes first." },
  { icon: Zap, title: "Fast browser processing", desc: "Most operations run directly in your browser for instant results." },
];

const TrustSection = () => {
  return (
    <section className="py-24 bg-card border-t">
      <div className="container max-w-6xl text-center">
        <h2 className="text-3xl font-display font-bold mb-4 text-foreground">
          The PDF software trusted by millions of users
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto mb-14">
          DocTools is your number one web app for editing PDF with ease. Enjoy all the tools you need to work efficiently with your digital documents while keeping your data safe and secure.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f) => (
            <div key={f.title} className="flex flex-col items-center rounded-xl border bg-background p-6">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-display font-bold text-sm text-foreground mb-1">{f.title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrustSection;