import { motion } from "framer-motion";
import { Shield, Zap, Layers, Globe, Smartphone, Sparkles } from "lucide-react";

const items = [
  { icon: Shield, title: "Privacy first", desc: "Files are processed in your browser. We never see them." },
  { icon: Zap, title: "Lightning fast", desc: "Instant results without waiting on cloud queues." },
  { icon: Layers, title: "Batch ready", desc: "Process multiple files at once with consistent settings." },
  { icon: Globe, title: "No upload wait", desc: "Work starts at once because your files never travel to a server." },
  { icon: Smartphone, title: "Mobile-ready", desc: "Every tool works on phones, tablets and desktops." },
  { icon: Sparkles, title: "No signup", desc: "Open the tool, get the result. No account required." },
];

const WhyDocTools = () => (
  <section className="border-y bg-muted/30 py-20">
    <div className="container max-w-6xl">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">Why DocTools</h2>
        <p className="mt-3 text-muted-foreground">Built for speed, privacy and scale.</p>
      </div>
      <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it, i) => (
          <motion.div
            key={it.title}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.04 }}
            className="rounded-2xl border bg-card p-6 transition-all hover:border-primary/30 hover:shadow-md"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <it.icon className="h-5 w-5 text-primary" />
            </div>
            <h3 className="font-display text-base font-semibold text-foreground">{it.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{it.desc}</p>
          </motion.div>
        ))}
      </div>
    </div>
  </section>
);

export default WhyDocTools;
