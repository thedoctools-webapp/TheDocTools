import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { subDays, format, startOfDay } from "date-fns";

interface DailyUsage {
  date: string;
  count: number;
}

interface ToolCount {
  tool_name: string;
  count: number;
}

export const useAnalytics = (days: number = 30) => {
  const { user } = useAuth();
  const [dailyUsage, setDailyUsage] = useState<DailyUsage[]>([]);
  const [topTools, setTopTools] = useState<ToolCount[]>([]);
  const [totalUsage, setTotalUsage] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchAnalytics = async () => {
      setLoading(true);
      const since = subDays(new Date(), days).toISOString();

      const { data } = await supabase
        .from("tool_usage")
        .select("tool_name, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: true });

      if (!data) {
        setLoading(false);
        return;
      }

      setTotalUsage(data.length);

      // Daily usage
      const dailyMap = new Map<string, number>();
      for (let i = 0; i < days; i++) {
        const d = format(startOfDay(subDays(new Date(), i)), "yyyy-MM-dd");
        dailyMap.set(d, 0);
      }
      data.forEach((row) => {
        const d = format(new Date(row.created_at), "yyyy-MM-dd");
        dailyMap.set(d, (dailyMap.get(d) || 0) + 1);
      });
      setDailyUsage(
        Array.from(dailyMap.entries())
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, count]) => ({ date, count }))
      );

      // Top tools
      const toolMap = new Map<string, number>();
      data.forEach((row) => {
        toolMap.set(row.tool_name, (toolMap.get(row.tool_name) || 0) + 1);
      });
      setTopTools(
        Array.from(toolMap.entries())
          .sort(([, a], [, b]) => b - a)
          .slice(0, 10)
          .map(([tool_name, count]) => ({ tool_name, count }))
      );

      setLoading(false);
    };

    fetchAnalytics();
  }, [user, days]);

  return { dailyUsage, topTools, totalUsage, loading };
};
