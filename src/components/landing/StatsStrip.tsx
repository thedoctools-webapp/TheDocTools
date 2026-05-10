import { motion } from "framer-motion";
import { allTools } from "@/lib/toolCategories";

const stats = [
  { value: `${allTools.length}+`, label: "Tools available" },
  { value: "100%", label: "Browser-based" },
  { value: "0", label: "Files uploaded" },
  { value: "Free", label: "Forever" },
];

const StatsStrip = () => (
  <section className="border-y bg-muted/30 py-8">
    <div className="container max-w-6xl">
      <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.05 }}
            className="text-center"
          >
            <div className="font-display text-2xl font-bold text-foreground sm:text-3xl">{s.value}</div>
            <div className="mt-1 text-xs text-muted-foreground sm:text-sm">{s.label}</div>
          </motion.div>
        ))}
      </div>
    </div>
  </section>
);

export default StatsStrip;
