import DashboardLayout from "@/components/dashboard/DashboardLayout";
import StatCard from "@/components/dashboard/StatCard";
import ActivityFeed from "@/components/dashboard/ActivityFeed";
import OnboardingChecklist from "@/components/dashboard/OnboardingChecklist";
import { FileText, Users, Wrench, HardDrive, TrendingUp, DollarSign } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const COLORS = ["hsl(var(--primary))", "hsl(var(--accent-foreground))", "hsl(var(--muted-foreground))", "hsl(var(--destructive))"];

const toolUsageData = [
  { name: "Merge PDF", count: 120 },
  { name: "Compress", count: 95 },
  { name: "Convert", count: 80 },
  { name: "Split", count: 65 },
  { name: "OCR", count: 40 },
];

const dailyVolume = [
  { day: "Mon", files: 45 },
  { day: "Tue", files: 62 },
  { day: "Wed", files: 58 },
  { day: "Thu", files: 71 },
  { day: "Fri", files: 89 },
  { day: "Sat", files: 32 },
  { day: "Sun", files: 28 },
];

const DashboardOverview = () => {
  const { data: profileCount = 0 } = useQuery({
    queryKey: ["profile-count"],
    queryFn: async () => {
      const { count } = await supabase.from("profiles").select("*", { count: "exact", head: true });
      return count || 0;
    },
  });

  const { data: toolUsageCount = 0 } = useQuery({
    queryKey: ["tool-usage-count"],
    queryFn: async () => {
      const { count } = await supabase.from("tool_usage").select("*", { count: "exact", head: true });
      return count || 0;
    },
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Dashboard Overview</h1>
          <p className="text-muted-foreground">Monitor your platform at a glance</p>
        </div>

        <OnboardingChecklist />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Files" value="0" icon={FileText} trend={{ value: 12, label: "vs last month" }} />
          <StatCard title="Total Users" value={profileCount} icon={Users} trend={{ value: 8, label: "vs last month" }} />
          <StatCard title="Tool Usage" value={toolUsageCount} icon={Wrench} trend={{ value: 23, label: "vs last month" }} />
          <StatCard title="Storage" value="0 MB" icon={HardDrive} />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Daily Processing Volume</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={dailyVolume}>
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Bar dataKey="files" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tool Popularity</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-center">
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={toolUsageData} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name }) => name}>
                    {toolUsageData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <DollarSign className="h-4 w-4" /> Revenue
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-foreground">$0</p>
              <p className="text-sm text-muted-foreground">No billing data yet</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4" /> API Requests
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-foreground">0</p>
              <p className="text-sm text-muted-foreground">No API usage yet</p>
            </CardContent>
          </Card>
        </div>

        <ActivityFeed />
      </div>
    </DashboardLayout>
  );
};

export default DashboardOverview;
