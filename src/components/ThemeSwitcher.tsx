import { Palette } from "lucide-react";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { useAppTheme, ThemePalette } from "@/hooks/useAppTheme";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const THEMES = [
  { id: "default", name: "Red Classic", color: "#F87171" },
  { id: "ocean", name: "Ocean Blue", color: "#38BDF8" },
  { id: "purple", name: "Purple AI", color: "#A78BFA" },
  { id: "sunset", name: "Sunset Orange", color: "#FDBA74" },
  { id: "dark-tech", name: "Dark Tech", color: "#22C55E" },
] as const;

export function ThemeSwitcher() {
  const { palette, setPalette, mounted } = useAppTheme();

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
      <PopoverContent className="w-64 p-4" align="end">
        <h3 className="font-semibold mb-3 text-foreground">Choose theme</h3>
        <div className="grid grid-cols-1 gap-2">
          {THEMES.map((theme) => (
            <motion.button
              key={theme.id}
              onClick={() => setPalette(theme.id as ThemePalette)}
              className={cn(
                "flex items-center gap-3 p-3 rounded-lg border-2 transition-all",
                palette === theme.id 
                  ? "border-primary bg-primary/5" 
                  : "border-transparent hover:bg-accent"
              )}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <div 
                className="w-6 h-6 rounded-full ring-2 ring-offset-2 ring-offset-background ring-border"
                style={{ backgroundColor: theme.color }}
              />
              <span className="font-medium text-foreground">{theme.name}</span>
              {palette === theme.id && (
                <motion.div 
                  layoutId="active-theme"
                  className="ml-auto w-2 h-2 rounded-full bg-primary"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
            </motion.button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
