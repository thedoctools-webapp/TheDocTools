import { Moon, Sun } from "lucide-react";
import { Button } from "./ui/button";
import { useAppTheme } from "@/hooks/useAppTheme";
import { motion } from "framer-motion";

export function DarkModeToggle() {
  const { isDark, toggleDarkMode, mounted } = useAppTheme();

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" className="relative overflow-hidden" aria-label="Toggle theme">
        <Sun className="h-5 w-5" aria-hidden="true" />
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleDarkMode}
      className="relative overflow-hidden"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={isDark}
    >
      <motion.div
        initial={false}
        animate={{ 
          rotate: isDark ? 180 : 0, 
          scale: isDark ? 0 : 1,
          opacity: isDark ? 0 : 1
        }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="absolute"
      >
        <Sun className="h-5 w-5" />
      </motion.div>
      <motion.div
        initial={false}
        animate={{ 
          rotate: isDark ? 0 : -180, 
          scale: isDark ? 1 : 0,
          opacity: isDark ? 1 : 0
        }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="absolute"
      >
        <Moon className="h-5 w-5" />
      </motion.div>
    </Button>
  );
}
