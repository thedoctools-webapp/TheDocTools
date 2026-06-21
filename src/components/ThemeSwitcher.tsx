import { Sun, Moon } from "lucide-react";
import { useAppTheme } from "@/hooks/useAppTheme";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function ThemeSwitcher() {
  const { theme, setTheme, mounted } = useAppTheme();

  if (!mounted) {
    return <div className="h-9 w-9 rounded-full bg-muted/50" aria-hidden />;
  }

  // Resolve the actual visual mode (system -> media query)
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const next = isDark ? "light" : "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(next)}
          className="relative h-9 w-9 rounded-full border bg-card text-muted-foreground transition-colors hover:text-foreground"
          aria-label={label}
        >
          <Sun
            className={`h-4 w-4 transition-all ${
              isDark ? "scale-0 -rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"
            }`}
          />
          <Moon
            className={`absolute h-4 w-4 transition-all ${
              isDark ? "scale-100 rotate-0 opacity-100" : "scale-0 rotate-90 opacity-0"
            }`}
          />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
