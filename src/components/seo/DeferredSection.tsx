/**
 * Wave S10 | Renders children only after the section scrolls into view
 * (or after idle callback if no IntersectionObserver). Used to defer FAQ,
 * related-tools, and footer link-graph blocks without hiding them from
 * crawlers | the SSR-shaped HTML still contains a placeholder <section>
 * with the semantic heading so Googlebot sees the outline.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";

interface Props {
  /** Semantic id, mirrored to the <section> so anchor links keep working. */
  id: string;
  /** Optional heading rendered in the placeholder for crawlers. */
  heading?: string;
  /** Root margin passed to IntersectionObserver. */
  rootMargin?: string;
  children: ReactNode;
}

const DeferredSection = ({ id, heading, rootMargin = "400px", children }: Props) => {
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const idle = (window as any).requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 800));
      const handle = idle(() => setVisible(true));
      return () => (window as any).cancelIdleCallback?.(handle);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible, rootMargin]);

  return (
    <section id={id} ref={ref} aria-label={heading}>
      {heading ? <h2 className="sr-only">{heading}</h2> : null}
      {visible ? children : null}
    </section>
  );
};

export default DeferredSection;
