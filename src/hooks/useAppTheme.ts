import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export function useAppTheme() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Clean up legacy multi-palette settings
    if (typeof window !== "undefined") {
      localStorage.removeItem("theme-palette");
      document.documentElement.removeAttribute("data-theme");
    }
  }, []);

  return {
    theme,
    setTheme,
    resolvedTheme,
    isDark: resolvedTheme === "dark",
    toggleDarkMode: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
    mounted,
  };
}
