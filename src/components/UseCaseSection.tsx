import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Minimize2, Repeat, Zap, Code } from "lucide-react";

const useCases = [
  { text: "Compress a PDF", href: "/compress-pdf", icon: Minimize2 },
  { text: "Convert image to JPG", href: "/image-converter", icon: Repeat },
  { text: "Generate a QR code", href: "/qr-code-generator", icon: Zap },
  { text: "Format JSON data", href: "/json-formatter", icon: Code },
  { text: "Merge multiple PDFs", href: "/merge-pdf", icon: Minimize2 },
  { text: "Remove image background", href: "/remove-background", icon: Repeat },
];

const UseCaseSection = () => {
  return (
    <section className="py-16">
      <div className="container max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10"
        >
          <h2 className="font-display text-3xl font-bold text-foreground">I want to...</h2>
          <p className="mt-2 text-muted-foreground">Quick access to common tasks</p>
        </motion.div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {useCases.map((uc, i) => (
            <motion.div
              key={uc.href}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
            >
              <Link
                to={uc.href}
                className="group flex items-center gap-3 rounded-xl border bg-card p-4 transition-all duration-250 hover:border-primary/30 hover:bg-accent/50"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <uc.icon className="h-4 w-4 text-primary" />
                </div>
                <span className="flex-1 text-sm font-medium text-foreground">{uc.text}</span>
                <ArrowRight className="h-4 w-4 text-muted-foreground/0 transition-all group-hover:text-muted-foreground group-hover:translate-x-0 -translate-x-1" />
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default UseCaseSection;
