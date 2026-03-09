import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Server, HardDrive, Activity, Clock } from "lucide-react";
import { Progress } from "@/components/ui/progress";

const services = [
  { name: "API Server", status: "healthy", uptime: "99.9%" },
  { name: "PDF Engine", status: "healthy", uptime: "99.7%" },
  { name: "Image Processor", status: "healthy", uptime: "99.8%" },
  { name: "OCR Service", status: "degraded", uptime: "97.2%" },
];

const SystemMonitoring = () => (
  <DashboardLayout>
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">System Monitoring</h1>
        <p className="text-muted-foreground">Monitor server health and performance</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2"><Server className="h-5 w-5 text-primary" /></div>
            <div>
              <p className="text-xs text-muted-foreground">CPU Usage</p>
              <p className="text-lg font-bold text-foreground">23%</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2"><HardDrive className="h-5 w-5 text-primary" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Memory</p>
              <p className="text-lg font-bold text-foreground">1.2 GB / 4 GB</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2"><Activity className="h-5 w-5 text-primary" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Queue</p>
              <p className="text-lg font-bold text-foreground">3 jobs</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2"><Clock className="h-5 w-5 text-primary" /></div>
            <div>
              <p className="text-xs text-muted-foreground">Avg. Processing</p>
              <p className="text-lg font-bold text-foreground">2.4s</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Service Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {services.map((s) => (
            <div key={s.name} className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`h-2.5 w-2.5 rounded-full ${s.status === "healthy" ? "bg-primary" : "bg-destructive"}`} />
                <span className="text-sm font-medium text-foreground">{s.name}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">{s.uptime} uptime</span>
                <Badge variant={s.status === "healthy" ? "default" : "destructive"}>{s.status}</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Storage Capacity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Used: 2.1 GB</span>
            <span className="text-muted-foreground">Total: 50 GB</span>
          </div>
          <Progress value={4.2} />
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default SystemMonitoring;
