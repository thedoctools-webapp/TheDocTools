import { useState, useCallback } from "react";
import { useLocalStorage } from "./useLocalStorage";

interface HistoryEntry {
  id: string;
  toolName: string;
  timestamp: number;
  fileName?: string;
  resultSize?: number;
}

export const useProcessingHistory = (toolName: string) => {
  const [history, setHistory] = useLocalStorage<HistoryEntry[]>("processing-history", []);

  const addEntry = useCallback((entry: Omit<HistoryEntry, "id" | "toolName" | "timestamp">) => {
    const newEntry: HistoryEntry = {
      id: crypto.randomUUID(),
      toolName,
      timestamp: Date.now(),
      ...entry,
    };
    setHistory((prev) => [newEntry, ...prev.filter((e) => e.toolName === toolName).slice(0, 9)]);
  }, [toolName, setHistory]);

  const toolHistory = history.filter((e) => e.toolName === toolName).slice(0, 10);

  return { history: toolHistory, addEntry };
};
