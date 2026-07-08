// Global keyboard shortcuts overlay.
// Press "?" anywhere (outside inputs) to reveal every shortcut we ship.
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Keyboard } from "lucide-react";

interface Shortcut {
  keys: string[];
  label: string;
}

const GROUPS: { title: string; items: Shortcut[] }[] = [
  {
    title: "Navigation",
    items: [
      { keys: ["⌘", "K"], label: "Open command palette / search tools" },
      { keys: ["Ctrl", "K"], label: "Open command palette (Windows / Linux)" },
      { keys: ["/"], label: "Focus the tool search" },
      { keys: ["g", "h"], label: "Go to home" },
      { keys: ["g", "t"], label: "Go to all tools" },
      { keys: ["g", "y"], label: "Go to your history" },
    ],
  },
  {
    title: "General",
    items: [
      { keys: ["?"], label: "Show this shortcuts overlay" },
      { keys: ["Esc"], label: "Close dialogs / palettes" },
    ],
  },
];

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable) return true;
  return false;
}

const ShortcutsOverlay = () => {
  const [open, setOpen] = useState(false);
  const [chord, setChord] = useState<string | null>(null);

  useEffect(() => {
    let chordTimer: number | undefined;

    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;

      // "?" opens overlay. Shift+/ produces "?" on US layouts.
      if (e.key === "?") {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }

      // "/" focuses the search input on pages that have one.
      if (e.key === "/") {
        const input = document.querySelector<HTMLInputElement>(
          'input[type="search"], input[data-search-input]'
        );
        if (input) {
          e.preventDefault();
          input.focus();
          input.select();
        }
        return;
      }

      // Two-key "g X" chords for quick navigation.
      if (chord === "g") {
        window.clearTimeout(chordTimer);
        setChord(null);
        const target =
          e.key === "h" ? "/" :
          e.key === "t" ? "/tools" :
          e.key === "y" ? "/history" :
          null;
        if (target) {
          e.preventDefault();
          window.location.assign(target);
        }
        return;
      }
      if (e.key === "g") {
        setChord("g");
        chordTimer = window.setTimeout(() => setChord(null), 900);
      }
    };

    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      window.clearTimeout(chordTimer);
    };
  }, [chord]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-primary" aria-hidden="true" />
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>
            Move around DocTools without touching the mouse.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 space-y-6">
          {GROUPS.map((g) => (
            <section key={g.title}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {g.title}
              </h3>
              <ul className="divide-y rounded-lg border bg-muted/20">
                {g.items.map((s) => (
                  <li
                    key={s.label}
                    className="flex items-center justify-between gap-4 px-3 py-2 text-sm"
                  >
                    <span className="text-foreground">{s.label}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {s.keys.map((k, i) => (
                        <kbd
                          key={i}
                          className="inline-flex h-6 min-w-6 items-center justify-center rounded border bg-background px-1.5 font-mono text-[11px] font-medium text-muted-foreground shadow-xs"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ShortcutsOverlay;
