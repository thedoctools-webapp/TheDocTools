import { Palette, Sun, Moon, Check } from "lucide-react";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { useAppTheme, ThemePalette } from "@/hooks/useAppTheme";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const THEMES = [
  { id: "default", name: "Red Classic", color: "#F87171", secondary: "#EF4444" },
  { id: "ocean", name: "Ocean Blue", color: "#38BDF8", secondary: "#2563EB" },
  { id: "purple", name: "Purple AI", color: "#A78BFA", secondary: "#7C3AED" },
  { id: "sunset", name: "Sunset Orange", color: "#FDBA74", secondary: "#F97316" },
  { id: "dark-tech", name: "Dark Tech", color: "#06B6D4", secondary: "#22C55E" },
] as const;

export function ThemeSwitcher() {
  const { palette, setPalette, isDark, toggleDarkMode, mounted } = useAppTheme();

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" className="relative">
        <Palette className="h-5 w-5" />
      </Button>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Palette className="h-5 w-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-5" align="end" sideOffset={8}>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-foreground tracking-wide">Appearance</h3>
          {/* Dark mode pill toggle */}
          <div className="relative flex items-center rounded-full bg-muted p-0.5 gap-0">
            <motion.div
              className="absolute top-0.5 bottom-0.5 w-[calc(50%-2px)] rounded-full bg-background shadow-sm"
              animate={{ x: isDark ? "calc(100% + 4px)" : 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
            />
            <button
              onClick={() => isDark && toggleDarkMode()}
              className={cn(
                "relative z-10 flex items-center justify-center w-8 h-7 rounded-full transition-colors",
                !isDark ? "text-foreground" : "text-muted-foreground"
              )}
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => !isDark && toggleDarkMode()}
              className={cn(
                "relative z-10 flex items-center justify-center w-8 h-7 rounded-full transition-colors",
                isDark ? "text-foreground" : "text-muted-foreground"
              )}
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Theme grid */}
        <div className="grid grid-cols-2 gap-2">
          {THEMES.map((theme) => {
            const isActive = palette === theme.id;
            return (
              <motion.button
                key={theme.id}
                onClick={() => setPalette(theme.id as ThemePalette)}
                className={cn(
                  "relative flex flex-col items-start gap-2 rounded-xl p-3 border-2 transition-all text-left",
                  isActive
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "border-transparent bg-muted/50 hover:bg-muted"
                )}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
              >
                {/* Gradient preview bar */}
                <div
                  className="w-full h-5 rounded-md"
                  style={{
                    background: `linear-gradient(135deg, ${theme.color}, ${theme.secondary})`,
                  }}
                />
                {/* Name + check */}
                <div className="flex items-center justify-between w-full">
                  <span className="text-xs font-medium text-foreground">{theme.name}</span>
                  {isActive && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 500, damping: 25 }}
                    >
                      <Check className="h-3.5 w-3.5 text-primary" />
                    </motion.div>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
