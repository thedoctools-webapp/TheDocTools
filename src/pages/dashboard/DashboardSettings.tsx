import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Settings, Palette, Moon, Sun } from "lucide-react";
import { useAppTheme, ThemePalette } from "@/hooks/useAppTheme";
import { cn } from "@/lib/utils";

const themes: { id: ThemePalette; name: string; description: string; preview: string }[] = [
  { id: "default", name: "Default", description: "Clean red accent theme", preview: "bg-[hsl(4,90%,58%)]" },
  { id: "ocean", name: "Ocean SaaS", description: "Cool blue professional theme", preview: "bg-[hsl(210,80%,55%)]" },
  { id: "purple", name: "Purple AI", description: "Vibrant purple futuristic theme", preview: "bg-[hsl(270,70%,55%)]" },
  { id: "sunset", name: "Sunset", description: "Warm orange gradient theme", preview: "bg-[hsl(25,90%,55%)]" },
  { id: "dark-tech", name: "Dark Tech", description: "Neon green cyberpunk theme", preview: "bg-[hsl(160,80%,50%)]" },
];

const DashboardSettings = () => {
  const { palette, setPalette, isDark, toggleDarkMode } = useAppTheme();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Settings</h1>
          <p className="text-muted-foreground">Customize your dashboard experience</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />} Appearance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={toggleDarkMode} className="gap-2">
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              Switch to {isDark ? "Light" : "Dark"} Mode
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Palette className="h-4 w-4" /> Theme Palette
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {themes.map((theme) => (
                <button
                  key={theme.id}
                  onClick={() => setPalette(theme.id)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border p-4 text-left transition-all hover:border-primary",
                    palette === theme.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border"
                  )}
                >
                  <div className={cn("h-10 w-10 shrink-0 rounded-lg", theme.preview)} />
                  <div>
                    <p className="text-sm font-medium text-foreground">{theme.name}</p>
                    <p className="text-xs text-muted-foreground">{theme.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings className="h-4 w-4" /> Notifications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Notification preferences coming soon</p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default DashboardSettings;
