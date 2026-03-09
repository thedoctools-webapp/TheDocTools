import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Clock, Star, Settings, TrendingUp, User, Users, BarChart3 } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useUserRole } from "@/hooks/useUserRole";
import { Shield } from "lucide-react";

const favoriteTools = [
  { name: "Merge PDF", href: "/merge-pdf", icon: "📎" },
  { name: "Compress PDF", href: "/compress-pdf", icon: "📦" },
  { name: "PDF to Word", href: "/pdf-to-word", icon: "📝" },
  { name: "Sign PDF", href: "/sign-pdf", icon: "✍️" },
];

const Dashboard = () => {
  const { profile, user } = useAuth();
  const { workspace, members } = useWorkspace();
  const { isAdmin } = useUserRole();

  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || "?";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 flex items-center gap-4"
          >
            <Avatar className="h-14 w-14">
              <AvatarImage src={profile?.avatar_url || ""} />
              <AvatarFallback className="text-lg">{initials}</AvatarFallback>
            </Avatar>
            <div>
              <h1 className="font-display text-3xl font-bold text-foreground">
                Welcome back, {profile?.full_name || user?.email?.split("@")[0] || "User"} 👋
              </h1>
              <p className="text-muted-foreground mt-1">
                Here's what's happening with your PDF tasks
              </p>
            </div>
          </motion.div>

          <div className="grid gap-6 md:grid-cols-3 mb-8">
            {[
              { label: "Files Processed", value: "0", icon: FileText },
              { label: "This Month", value: "0", icon: TrendingUp },
              { label: "Member Since", value: new Date(user?.created_at || Date.now()).toLocaleDateString("en-US", { month: "short", year: "numeric" }), icon: Star },
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {stat.label}
                    </CardTitle>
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
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="h-5 w-5" />
                    Quick Access
                  </CardTitle>
                  <CardDescription>Your favorite PDF tools</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3">
                    {favoriteTools.map((tool) => (
                      <Button
                        key={tool.name}
                        variant="outline"
                        className="h-auto flex-col gap-2 py-4"
                        asChild
                      >
                        <Link to={tool.href}>
                          <span className="text-2xl">{tool.icon}</span>
                          <span className="text-sm">{tool.name}</span>
                        </Link>
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5" />
                    Account Info
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Email</span>
                    <span className="text-foreground">{user?.email}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Name</span>
                    <span className="text-foreground">{profile?.full_name || "Not set"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Bio</span>
                    <span className="text-foreground truncate max-w-[200px]">{profile?.bio || "Not set"}</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Settings
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Button variant="ghost" className="w-full justify-start" asChild>
                      <Link to="/profile">Profile Settings</Link>
                    </Button>
                    <Button variant="ghost" className="w-full justify-start" asChild>
                      <Link to="/pricing">Billing & Plans</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Team
                  </CardTitle>
                  <CardDescription>
                    {workspace?.name} · {members.length} member{members.length !== 1 ? "s" : ""}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button variant="ghost" className="w-full justify-start" asChild>
                    <Link to="/team">Manage Team</Link>
                  </Button>
                  <Button variant="ghost" className="w-full justify-start" asChild>
                    <Link to="/workspace-settings">Workspace Settings</Link>
                  </Button>
                  <Button variant="ghost" className="w-full justify-start" asChild>
                    <Link to="/analytics">
                      <BarChart3 className="h-4 w-4 mr-2" /> Analytics
                    </Link>
                  </Button>
                </CardContent>
              </Card>

              {isAdmin && (
                <Card className="mt-6 border-primary/30 bg-primary/5">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-primary">
                      <Shield className="h-5 w-5" />
                      Admin
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Button variant="default" className="w-full" asChild>
                      <Link to="/admin">Open Admin Panel</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}
            </motion.div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Dashboard;
