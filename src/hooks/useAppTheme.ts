import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export type ThemePalette = "default" | "ocean" | "purple" | "sunset" | "dark-tech";

export function useAppTheme() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [palette, setPaletteState] = useState<ThemePalette>("default");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Restore saved palette on mount
    const saved = localStorage.getItem("theme-palette") as ThemePalette;
    if (saved && saved !== "default") {
      document.documentElement.setAttribute("data-theme", saved);
      setPaletteState(saved);
    }
  }, []);

  const setPalette = (newPalette: ThemePalette) => {
    if (newPalette === "default") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", newPalette);
    }
    localStorage.setItem("theme-palette", newPalette);
    setPaletteState(newPalette);
    
    // Auto-enable dark mode for dark-tech theme
    if (newPalette === "dark-tech" && resolvedTheme !== "dark") {
      setTheme("dark");
    }
  };

  const toggleDarkMode = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return {
    palette,
    setPalette,
    isDark: resolvedTheme === "dark",
    toggleDarkMode,
    mounted,
  };
}
