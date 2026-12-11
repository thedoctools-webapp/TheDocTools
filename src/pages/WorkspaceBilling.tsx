import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CreditCard, Users, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useWorkspaceBilling } from "@/hooks/useWorkspaceBilling";
import PageSkeleton from "@/components/PageSkeleton";

const WorkspaceBilling = () => {
  const { workspace, loading: wsLoading } = useWorkspace();
  const { data, loading } = useWorkspaceBilling(workspace?.id);

  if (wsLoading || loading || !data) return <PageSkeleton />;

  const pct = data.seats > 0 ? Math.min(100, Math.round((data.seatsUsed / data.seats) * 100)) : 0;
  const nearCap = data.seatsUsed >= data.seats;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-3xl space-y-6">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="font-display text-3xl font-bold text-foreground flex items-center gap-2 mb-2">
              <CreditCard className="h-8 w-8" />
              Workspace Billing
            </h1>
            <p className="text-muted-foreground mb-8">
              Manage your plan, seats, and team billing for {workspace?.name ?? "your workspace"}.
            </p>
          </motion.div>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Current plan</CardTitle>
                  <CardDescription>Active subscription for this workspace</CardDescription>
                </div>
                <Badge variant={data.status === "active" || data.status === "trialing" ? "default" : "secondary"}>
                  {data.status ?? "free"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-2xl font-semibold">{data.planName ?? "Free"}</span>
                {data.planCode && <span className="text-sm text-muted-foreground">({data.planCode})</span>}
              </div>
              {data.currentPeriodEnd && (
                <p className="text-sm text-muted-foreground">
                  Renews {new Date(data.currentPeriodEnd).toLocaleDateString()}
                </p>
              )}
              <div className="flex gap-2 pt-2">
                <Button asChild>
                  <Link to="/pricing"><Sparkles className="h-4 w-4 mr-1" /> Upgrade plan</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/pricing/enterprise">Talk to sales</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" /> Seats</CardTitle>
              <CardDescription>
                Team members counted include active and pending invites.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-baseline justify-between">
                <span className="text-3xl font-display font-semibold">
                  {data.seatsUsed}<span className="text-muted-foreground text-lg"> / {data.seats}</span>
                </span>
                {nearCap && <Badge variant="destructive">Seat limit reached</Badge>}
              </div>
              <Progress value={pct} />
              <p className="text-sm text-muted-foreground">
                {nearCap
                  ? "Upgrade your plan or remove inactive members to invite more."
                  : `${data.seats - data.seatsUsed} seat${data.seats - data.seatsUsed === 1 ? "" : "s"} available.`}
              </p>
              <div className="flex gap-2 pt-2">
                <Button asChild variant="outline"><Link to="/workspace">Manage members</Link></Button>
                <Button asChild><Link to="/pricing">Add seats</Link></Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default WorkspaceBilling;
