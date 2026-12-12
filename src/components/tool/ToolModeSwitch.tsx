import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

/**
 * Look-alike tools share one switch so visitors can jump between modes
 * without hunting. Every page keeps its own address (and search traffic).
 */
const MODE_GROUPS: { label: string; modes: { label: string; href: string }[] }[] = [
  { label: "Compression", modes: [
    { label: "Compress PDF", href: "/compress-pdf" },
    { label: "Web optimize", href: "/optimize-pdf" },
    { label: "Compress page images", href: "/compress-images-pdf" },
    { label: "Lower resolution", href: "/reduce-pdf-resolution" },
  ] },
  { label: "Format", modes: [
    { label: "Any image", href: "/image-compressor" },
    { label: "JPG", href: "/jpg-compressor" },
    { label: "PNG", href: "/png-compressor" },
    { label: "WebP", href: "/webp-compressor" },
  ] },
  { label: "Clean-up", modes: [
    { label: "Clean", href: "/clean-pdf" },
    { label: "Hidden data", href: "/remove-hidden-data" },
    { label: "Unused parts", href: "/remove-unused-objects" },
  ] },
  { label: "Mark", modes: [{ label: "Highlight", href: "/highlight-pdf" }, { label: "Underline", href: "/underline-pdf-text" }, { label: "Strike through", href: "/strikethrough-pdf-text" }] },
  { label: "Draw", modes: [{ label: "Shapes", href: "/add-shapes-pdf" }, { label: "Arrows", href: "/add-arrows-pdf" }] },
  { label: "Note type", modes: [{ label: "Comment (removable)", href: "/annotate-pdf" }, { label: "Printed note box", href: "/pdf-markup-tool" }] },
  { label: "PDF forms", modes: [{ label: "Fill in a form", href: "/fill-pdf-forms" }, { label: "Create a form", href: "/create-fillable-pdf" }] },
  { label: "Save pages as", modes: [{ label: "JPG", href: "/pdf-to-jpg" }, { label: "PNG", href: "/pdf-to-png" }, { label: "Thumbnails", href: "/pdf-thumbnail-generator" }] },
  { label: "Picture type", modes: [{ label: "JPG", href: "/jpg-to-pdf" }, { label: "PNG", href: "/png-to-pdf" }] },
  { label: "Mode", modes: [{ label: "Encode", href: "/base64-encoder" }, { label: "Decode", href: "/base64-decoder" }] },
  { label: "Mode", modes: [{ label: "Encode", href: "/base58-encoder" }, { label: "Decode", href: "/base58-decoder" }] },
  { label: "Mode", modes: [{ label: "Encode", href: "/url-encoder" }, { label: "Decode", href: "/url-decoder" }] },
  { label: "Mode", modes: [{ label: "Escape", href: "/string-escape" }, { label: "Unescape", href: "/string-unescape" }] },
  { label: "Mode", modes: [{ label: "Escape", href: "/unicode-escape" }, { label: "Unescape", href: "/unicode-unescape" }] },
  { label: "Mode", modes: [{ label: "Encode", href: "/html-encoder" }, { label: "Decode", href: "/html-decoder" }] },
  { label: "Algorithm", modes: [
    { label: "MD5", href: "/md5-generator" },
    { label: "SHA-1", href: "/sha1-generator" },
    { label: "SHA-256", href: "/sha256-generator" },
    { label: "SHA-512", href: "/sha512-generator" },
  ] },
  { label: "List format", modes: [{ label: "Text to list", href: "/text-to-list" }, { label: "List to text", href: "/list-to-text" }] },
  { label: "Mode", modes: [{ label: "Parse", href: "/query-string-parser" }, { label: "Build", href: "/query-string-builder" }] },
  { label: "Text counts", modes: [{ label: "Character Counter", href: "/character-counter" }, { label: "Word Counter", href: "/word-counter" }] },
  { label: "Calculators", modes: [
    { label: "Percentage", href: "/percentage-calculator" },
    { label: "BMI", href: "/bmi-calculator" },
    { label: "Average", href: "/average-calculator" },
    { label: "Discount", href: "/discount-calculator" },
    { label: "Tip", href: "/tip-calculator" },
    { label: "Loan", href: "/loan-calculator" },
    { label: "Age", href: "/age-calculator" },
    { label: "Date difference", href: "/date-difference-calculator" },
    { label: "Time duration", href: "/time-duration-calculator" },
    { label: "EMI", href: "/emi-calculator" },
    { label: "Mortgage", href: "/mortgage-calculator" },
    { label: "ROI", href: "/roi-calculator" },
    { label: "Break-even", href: "/break-even-calculator" },
    { label: "Sales tax", href: "/sales-tax-calculator" },
    { label: "Fuel cost", href: "/fuel-cost-calculator" },
    { label: "Compound interest", href: "/compound-interest-calculator" },
    { label: "Profit margin", href: "/profit-margin-calculator" },
  ] },
];

const ToolModeSwitch = () => {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, "") || "/";
  const group = MODE_GROUPS.find((g) => g.modes.some((m) => m.href === path));
  if (!group) return null;

  return (
    <nav aria-label={`${group.label} switch`} className="mb-6 flex flex-wrap items-center gap-2">
      <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{group.label}</span>
      <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/30 p-1">
        {group.modes.map((m) => {
          const active = m.href === path;
          return (
            <Link
              key={m.href}
              to={m.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-[40px] items-center rounded-md px-3 text-sm font-medium transition-colors",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {m.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default ToolModeSwitch;
