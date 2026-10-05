import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
  glyphOnly?: boolean;
  size?: "sm" | "md" | "lg";
  to?: string;
}

const sizes = {
  sm: { g: "h-6 w-6", t: "text-base" },
  md: { g: "h-7 w-7", t: "text-lg" },
  lg: { g: "h-8 w-8", t: "text-xl" },
};

export const BrandGlyph = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      "relative inline-flex items-center justify-center rounded-[8px] overflow-hidden",
      "bg-[linear-gradient(135deg,hsl(var(--primary))_0%,hsl(var(--primary)/0.75)_60%,hsl(var(--primary)/0.55)_100%)]",
      "shadow-[0_4px_14px_-4px_hsl(var(--primary)/0.55),inset_0_1px_0_0_hsl(0_0%_100%/0.25)]",
      "ring-1 ring-inset ring-white/10",
      className,
    )}
  >
    <svg viewBox="0 0 24 24" fill="none" className="h-[62%] w-[62%] text-primary-foreground">
      <path
        d="M5 4h9l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        opacity="0.9"
      />
      <path d="M14 4v5h5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" opacity="0.9" />
      <circle cx="11.5" cy="14.5" r="1.6" fill="currentColor" />
      <path d="M8 18h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
    <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_10%_0%,hsl(0_0%_100%/0.3),transparent_55%)]" />
  </span>
);

export const BrandMark = ({ className, glyphOnly, size = "md", to = "/" }: BrandMarkProps) => {
  const s = sizes[size];
  return (
    <Link
      to={to}
      aria-label="DocTools home"
      className={cn("group inline-flex min-h-[44px] items-center gap-2", className)}
    >
      <BrandGlyph className={s.g} />
      {!glyphOnly && (
        <span
          className={cn(
            "font-display font-bold tracking-tight text-foreground",
            "transition-colors",
            s.t,
          )}
        >
          Doc<span className="text-muted-foreground">Tools</span>
        </span>
      )}
    </Link>
  );
};

export default BrandMark;
