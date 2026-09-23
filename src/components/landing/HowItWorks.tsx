import { motion } from "framer-motion";
import { Search, MousePointerClick, Download } from "lucide-react";

const steps = [
  { icon: Search, title: "Find your tool", desc: "Search the whole catalogue or browse categories. Find what you need in seconds." },
  { icon: MousePointerClick, title: "Use instantly", desc: "Drop files or paste content. Everything runs in your browser, privately." },
  { icon: Download, title: "Download result", desc: "Get your output instantly. No accounts, no waiting, no watermarks." },
];

const HowItWorks = () => (
  <section className="py-20">
    <div className="container max-w-6xl">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">How it works</h2>
        <p className="mt-3 text-muted-foreground">From task to result in three simple steps.</p>
      </div>
      <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
        {steps.map((s, i) => (
          <motion.div
            key={s.title}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="relative rounded-2xl border bg-card p-6 transition-all hover:border-primary/30 hover:shadow-lg"
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
              <s.icon className="h-5 w-5 text-primary" />
            </div>
            <div className="absolute right-5 top-5 font-display text-3xl font-bold text-muted-foreground/60">
              {String(i + 1).padStart(2, "0")}
            </div>
            <h3 className="font-display text-lg font-semibold text-foreground">{s.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
          </motion.div>
        ))}
      </div>
    </div>
  </section>
);

export default HowItWorks;
