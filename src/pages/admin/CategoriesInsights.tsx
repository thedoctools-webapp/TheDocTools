import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { TrendingUp, TrendingDown, Sparkles, RefreshCw } from "lucide-react";

interface TrendingRow {
  category_id: string;
  slug: string;
  display_name: string;
  path: string;
  total_views: number;
  total_clicks: number;
  avg_ctr: number;
  ai_uses: number;
  trend_score: number;
}

interface UnderRow {
  category_id: string;
  slug: string;
  display_name: string;
  path: string;
  total_views: number;
  total_clicks: number;
  avg_ctr: number;
}

export default function CategoriesInsights() {
  const [days, setDays] = useState(7);
  const [rolling, setRolling] = useState(false);

  const trending = useQuery({
    queryKey: ["cat-trending", days],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_trending_categories", {
        _days: days, _limit: 25,
      });
      if (error) throw error;
      return (data ?? []) as TrendingRow[];
    },
  });

  const under = useQuery({
    queryKey: ["cat-underperforming", days],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_underperforming_categories", {
        _days: Math.max(days, 14), _limit: 25,
      });
      if (error) throw error;
      return (data ?? []) as UnderRow[];
    },
  });

  const runRollup = async () => {
    setRolling(true);
    try {
      const { data, error } = await supabase.functions.invoke("category-analytics-rollup");
      if (error) throw error;
      toast.success(`Rollup complete: ${JSON.stringify(data?.result ?? data)}`);
      trending.refetch();
      under.refetch();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRolling(false);
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Sparkles className="h-7 w-7 text-primary" />
            Category Insights
          </h1>
          <p className="text-muted-foreground text-sm">
            Rolling {days}-day performance across the live taxonomy.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={1}
            max={90}
            value={days}
            onChange={(e) => setDays(Math.max(1, Math.min(90, Number(e.target.value) || 7)))}
            className="w-24"
            aria-label="Rolling window in days"
          />
          <Button onClick={runRollup} disabled={rolling} variant="secondary">
            <RefreshCw className={`h-4 w-4 mr-2 ${rolling ? "animate-spin" : ""}`} />
            Run rollup
          </Button>
        </div>
      </div>

      <Tabs defaultValue="trending" className="w-full">
        <TabsList>
          <TabsTrigger value="trending">
            <TrendingUp className="h-4 w-4 mr-2" /> Trending
          </TabsTrigger>
          <TabsTrigger value="under">
            <TrendingDown className="h-4 w-4 mr-2" /> Underperforming
          </TabsTrigger>
        </TabsList>

        <TabsContent value="trending">
          <Card>
            <CardHeader>
              <CardTitle>Top trending categories</CardTitle>
            </CardHeader>
            <CardContent>
              {trending.isLoading ? (
                <p className="text-muted-foreground">Loading...</p>
              ) : (trending.data?.length ?? 0) === 0 ? (
                <p className="text-muted-foreground">
                  No analytics yet. Run the rollup once events accumulate.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Views</TableHead>
                      <TableHead className="text-right">Clicks</TableHead>
                      <TableHead className="text-right">CTR</TableHead>
                      <TableHead className="text-right">AI uses</TableHead>
                      <TableHead className="text-right">Score</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {trending.data!.map((r) => (
                      <TableRow key={r.category_id}>
                        <TableCell>
                          <div className="font-medium">{r.display_name}</div>
                          <div className="text-xs text-muted-foreground">{r.path}</div>
                        </TableCell>
                        <TableCell className="text-right">{r.total_views}</TableCell>
                        <TableCell className="text-right">{r.total_clicks}</TableCell>
                        <TableCell className="text-right">
                          {(Number(r.avg_ctr) * 100).toFixed(1)}%
                        </TableCell>
                        <TableCell className="text-right">{r.ai_uses}</TableCell>
                        <TableCell className="text-right font-semibold">
                          {Number(r.trend_score).toFixed(1)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="under">
          <Card>
            <CardHeader>
              <CardTitle>Underperforming categories</CardTitle>
            </CardHeader>
            <CardContent>
              {under.isLoading ? (
                <p className="text-muted-foreground">Loading...</p>
              ) : (under.data?.length ?? 0) === 0 ? (
                <p className="text-muted-foreground">Nothing flagged.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Views</TableHead>
                      <TableHead className="text-right">Clicks</TableHead>
                      <TableHead className="text-right">CTR</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {under.data!.map((r) => (
                      <TableRow key={r.category_id}>
                        <TableCell>
                          <div className="font-medium">{r.display_name}</div>
                          <div className="text-xs text-muted-foreground">{r.path}</div>
                        </TableCell>
                        <TableCell className="text-right">{r.total_views}</TableCell>
                        <TableCell className="text-right">{r.total_clicks}</TableCell>
                        <TableCell className="text-right">
                          {(Number(r.avg_ctr) * 100).toFixed(1)}%
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
