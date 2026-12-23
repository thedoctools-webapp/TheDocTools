import { Lock, Search, Download } from "lucide-react";

// Factual product guidance, not simulated visitor or usage statistics.
export default function LiveActivityTicker() {
  const items = [
    { icon: Search, label: "Free tools | no signup required" },
    { icon: Lock, label: "File conversion runs on your device" },
    { icon: Download, label: "Download results directly from your browser" },
  ];
  return (
    <section aria-label="Tool essentials" className="border-y border-border bg-card/40">
      <div className="page-container py-4">
        <ul className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-muted-foreground">
          {items.map(({ icon: Icon, label }) => (
            <li key={label} className="inline-flex items-center gap-2">
              <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
