import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarChart3, Users, Settings, Shield, FileText, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const AdminPanel = () => {
  const { data: userCount = 0 } = useQuery({
    queryKey: ["admin-user-count"],
    queryFn: async () => {
      const { count } = await supabase.from("profiles").select("*", { count: "exact", head: true });
      return count ?? 0;
    },
  });

  const { data: toolUsageCount = 0 } = useQuery({
    queryKey: ["admin-tool-usage-count"],
    queryFn: async () => {
      const { count } = await supabase.from("tool_usage").select("*", { count: "exact", head: true });
      return count ?? 0;
    },
  });

  const { data: recentUsage = [] } = useQuery({
    queryKey: ["admin-recent-usage"],
    queryFn: async () => {
      const { data } = await supabase
        .from("tool_usage")
        .select("tool_name, created_at")
        .order("created_at", { ascending: false })
        .limit(10);
      return data ?? [];
    },
  });

  const stats = [
    { label: "Total Users", value: userCount, icon: Users },
    { label: "Tool Usage (All Time)", value: toolUsageCount, icon: FileText },
    { label: "Active Tools", value: "30+", icon: TrendingUp },
  ];

  const adminLinks = [
    { label: "Analytics", href: "/analytics", icon: BarChart3, description: "View usage charts and metrics" },
    { label: "Team Management", href: "/team", icon: Users, description: "Manage workspace members" },
    { label: "Workspace Settings", href: "/workspace-settings", icon: Settings, description: "Configure workspace" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-6xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
            <h1 className="font-display text-3xl font-bold text-foreground flex items-center gap-2">
              <Shield className="h-8 w-8 text-primary" /> Admin Panel
            </h1>
            <p className="text-muted-foreground mt-1">Manage your platform and monitor usage</p>
          </motion.div>

          <div className="grid gap-6 md:grid-cols-3 mb-8">
            {stats.map((stat, i) => (
              <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
                    <stat.icon className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-foreground">{stat.value}</div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <Card>
                <CardHeader>
                  <CardTitle>Quick Navigation</CardTitle>
                  <CardDescription>Admin sections</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {adminLinks.map((link) => (
                    <Button key={link.href} variant="ghost" className="w-full justify-start gap-3" asChild>
                      <Link to={link.href}>
                        <link.icon className="h-4 w-4" />
                        <div className="text-left">
                          <div className="text-sm font-medium">{link.label}</div>
                          <div className="text-xs text-muted-foreground">{link.description}</div>
                        </div>
                      </Link>
                    </Button>
                  ))}
                </CardContent>
              </Card>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
              <Card>
                <CardHeader>
                  <CardTitle>Recent Tool Usage</CardTitle>
                  <CardDescription>Last 10 tool operations</CardDescription>
                </CardHeader>
                <CardContent>
                  {recentUsage.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No usage data yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {recentUsage.map((item, i) => (
                        <div key={i} className="flex justify-between text-sm">
                          <span className="text-foreground">{item.tool_name}</span>
                          <span className="text-muted-foreground">
                            {new Date(item.created_at!).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AdminPanel;
