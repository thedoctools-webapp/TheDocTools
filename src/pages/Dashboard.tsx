import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Clock, Star, Settings, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const recentFiles = [
  { name: "report-2024.pdf", tool: "Compress PDF", date: "2 hours ago", size: "2.4 MB → 1.1 MB" },
  { name: "contract.pdf", tool: "Sign PDF", date: "Yesterday", size: "1.2 MB" },
  { name: "presentation.pdf", tool: "PDF to JPG", date: "2 days ago", size: "5.8 MB" },
];

const favoriteTools = [
  { name: "Merge PDF", href: "/merge-pdf", icon: "📎" },
  { name: "Compress PDF", href: "/compress-pdf", icon: "📦" },
  { name: "PDF to Word", href: "/pdf-to-word", icon: "📝" },
  { name: "Sign PDF", href: "/sign-pdf", icon: "✍️" },
];

const stats = [
  { label: "Files Processed", value: "127", icon: FileText },
  { label: "This Month", value: "34", icon: TrendingUp },
  { label: "Favorite Tool", value: "Compress", icon: Star },
];

const Dashboard = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <h1 className="font-display text-3xl font-bold text-foreground">
              Welcome back! 👋
            </h1>
            <p className="text-muted-foreground mt-1">
              Here's what's happening with your PDF tasks
            </p>
          </motion.div>

          <div className="grid gap-6 md:grid-cols-3 mb-8">
            {stats.map((stat, index) => (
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
                    <Clock className="h-5 w-5" />
                    Recent Files
                  </CardTitle>
                  <CardDescription>Your recently processed documents</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {recentFiles.map((file, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between rounded-lg border bg-muted/30 p-3"
                      >
                        <div className="flex items-center gap-3">
                          <FileText className="h-8 w-8 text-primary" />
                          <div>
                            <p className="font-medium text-foreground">{file.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {file.tool} · {file.date}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs text-muted-foreground">{file.size}</span>
                      </div>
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

              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Account Settings
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Button variant="ghost" className="w-full justify-start">
                      Profile Settings
                    </Button>
                    <Button variant="ghost" className="w-full justify-start">
                      Billing & Plans
                    </Button>
                    <Button variant="ghost" className="w-full justify-start">
                      API Keys
                    </Button>
                  </div>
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

export default Dashboard;
