import { Sun, Moon, Monitor } from "lucide-react";
import { useAppTheme } from "@/hooks/useAppTheme";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "system", label: "System", Icon: Monitor },
] as const;

export function ThemeSwitcher() {
  const { theme, setTheme, mounted } = useAppTheme();

  if (!mounted) {
    return (
      <div className="h-9 w-[108px] rounded-full bg-muted/50" aria-hidden />
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="relative inline-flex h-9 items-center rounded-full border border-border bg-card p-0.5"
    >
      {OPTIONS.map(({ id, label, Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setTheme(id)}
            className={cn(
              "relative z-10 flex h-8 w-8 items-center justify-center rounded-full transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}
