// R10 | Route-scoped error boundary. Isolates a crashed route from the shell
// so the header, footer, and navigation stay interactive. Any caught error is
// reported through the existing errorReporter pipeline (analytics + admin
// observability) and shown as a recoverable UI with a retry action.
import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";

interface Props {
  children: ReactNode;
  /** Route or feature name for grouping in analytics. */
  scope?: string;
  /** Clears a prior route failure after navigation. */
  resetKey?: string;
}

interface State {
  error: Error | null;
}

export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    try {
      trackEvent("route.error", {
        scope: this.props.scope ?? "unknown",
        message: error.message.slice(0, 200),
        component_stack: info.componentStack?.slice(0, 500),
        path: typeof window !== "undefined" ? window.location.pathname : undefined,
      });
    } catch {
      // Never let the reporter itself crash the boundary.
    }
  }

  componentDidUpdate(previousProps: Props) {
    if (this.state.error && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  handleRetry = () => {
    // A render error often comes from a stale lazy-loaded bundle. Reloading
    // fetches the current asset graph instead of immediately rendering the
    // same failed tree again.
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div
        role="alert"
        className="mx-auto flex max-w-xl flex-col items-center gap-4 px-6 py-16 text-center"
      >
        <AlertTriangle className="h-10 w-10 text-destructive" aria-hidden />
        <h1 className="text-2xl font-semibold text-foreground">
          Something went wrong on this page
        </h1>
        <p className="text-sm text-muted-foreground">
          The rest of the app is still working. You can retry this section or
          navigate elsewhere from the header.
        </p>
        <Button onClick={this.handleRetry} variant="default">
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
          Try again
        </Button>
      </div>
    );
  }
}

const RouteErrorBoundaryWithLocation = (props: Omit<Props, "resetKey">) => {
  const { pathname, search } = useLocation();
  return <RouteErrorBoundary {...props} resetKey={`${pathname}${search}`} />;
};

export default RouteErrorBoundaryWithLocation;
