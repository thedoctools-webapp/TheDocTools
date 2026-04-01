import { useState, useCallback } from "react";

const STORAGE_KEY = "doctools-recent";
const MAX = 8;

const getStored = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
};

export const useRecentTools = () => {
  const [recentHrefs, setRecentHrefs] = useState<string[]>(getStored);

  const addRecent = useCallback((href: string) => {
    setRecentHrefs((prev) => {
      const next = [href, ...prev.filter((h) => h !== href)].slice(0, MAX);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { recentHrefs, addRecent };
};
