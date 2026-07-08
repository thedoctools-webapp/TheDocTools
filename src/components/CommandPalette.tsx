// Phase 5: upgraded command palette with fuzzy search + recent tools.
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Clock, ArrowRight } from "lucide-react";
import { useToolSearch, getRecentTools, pushRecentTool } from "@/hooks/useToolSearch";
import { trackEvent } from "@/lib/analytics";

const CommandPalette = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const recent = useMemo(() => (open ? getRecentTools() : []), [open]);
  const results = useToolSearch(query, 30);

  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2) return;
    const t = setTimeout(() => {
      trackEvent("search.query", { query: q, resultCount: results.length });
    }, 500);
    return () => clearTimeout(t);
  }, [query, open, results.length]);

  const go = (href: string) => {
    pushRecentTool(href);
    trackEvent("search.select", { query, href });
    setOpen(false);
    setQuery("");
    navigate(href);
  };

  // Group by category for readability.
  const grouped = useMemo(() => {
    const map = new Map<string, typeof results>();
    for (const r of results) {
      const k = r.categoryLabel ?? "Other";
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(r);
    }
    return Array.from(map.entries()).slice(0, 8);
  }, [results]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Search 500+ tools..."
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>No tools match "{query}".</CommandEmpty>

        {!query && recent.length > 0 && (
          <>
            <CommandGroup heading="Recent">
              {recent.map((t) => {
                const Icon = t.icon;
                return (
                  <CommandItem key={`recent-${t.href}`} value={`recent-${t.title}`} onSelect={() => go(t.href)}>
                    <Clock className="mr-2 h-4 w-4 text-muted-foreground" />
                    <span>{t.title}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{t.categoryLabel}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {grouped.map(([label, items]) => (
          <CommandGroup key={label} heading={label}>
            {items.map((t) => {
              const Icon = t.icon;
              return (
                <CommandItem
                  key={t.href}
                  value={`${t.title} ${t.tags.join(" ")} ${t.href}`}
                  onSelect={() => go(t.href)}
                >
                  <Icon className="mr-2 h-4 w-4" />
                  <span>{t.title}</span>
                  <span className="ml-auto text-xs text-muted-foreground truncate max-w-[40%]">
                    {t.description}
                  </span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        ))}

        {query && (
          <>
            <CommandSeparator />
            <CommandGroup>
              <CommandItem onSelect={() => { setOpen(false); navigate(`/search?q=${encodeURIComponent(query)}`); }}>
                <ArrowRight className="mr-2 h-4 w-4" />
                View all results for "{query}"
              </CommandItem>
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
};

export default CommandPalette;
