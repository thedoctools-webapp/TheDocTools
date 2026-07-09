import { useTelemetryConsent } from "@/hooks/useTelemetryConsent";
import { Button } from "@/components/ui/button";
import { BarChart3, X } from "lucide-react";

const TelemetryConsentBanner = () => {
  const { state, grant, deny } = useTelemetryConsent();
  if (state !== undefined) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Analytics consent"
      className="fixed bottom-4 left-1/2 z-[70] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 rounded-2xl border border-border/60 bg-card/95 p-4 shadow-2xl backdrop-blur"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <BarChart3 className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">Help improve DocTools</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Files are processed in your browser and never uploaded. May we collect anonymous usage counts (tool name, success/error, duration) to prioritize fixes? You can change this anytime in your profile.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={grant}>Allow analytics</Button>
            <Button size="sm" variant="outline" onClick={deny}>Decline</Button>
          </div>
        </div>
        <button
          onClick={deny}
          aria-label="Decline analytics"
          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default TelemetryConsentBanner;
