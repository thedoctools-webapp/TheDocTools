import { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * Scroll-reveal wrapper for landing sections. Animates once when the section
 * enters the viewport and becomes a no-op when the visitor prefers reduced
 * motion, so nothing moves for people who asked for stillness.
 */
const Reveal = ({ children, delay = 0 }: { children: ReactNode; delay?: number }) => {
  const reduced = useReducedMotion();
  if (reduced) return <>{children}</>;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
};

export default Reveal;
