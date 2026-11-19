import { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Scroll-reveal wrapper for landing sections. Animates once when the section
 * enters the viewport and becomes a no-op when the visitor prefers reduced
 * motion, so nothing moves for people who asked for stillness.
 */
const Reveal = ({ children, delay = 0 }: { children: ReactNode; delay?: number }) => {
  const reduced = useReducedMotion();
  const mobile = useIsMobile();
  if (reduced || mobile) return <>{children}</>;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0, margin: "0px 0px -80px 0px" }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
};

export default Reveal;
