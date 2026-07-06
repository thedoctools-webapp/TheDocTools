import React from "react";
import { AppException, isAppException } from "../base/AppException";
import { safeStringify, scrub } from "../filters/scrub";

interface State {
  error: AppException | Error | null;
}

interface Props {
  fallback?: (error: Error, reset: () => void) => React.ReactNode;
  onError?: (error: unknown, info: React.ErrorInfo) => void;
  children: React.ReactNode;
}

export class UIErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    const payload = {
      code: isAppException(error) ? error.code : "system.unexpected",
      severity: isAppException(error) ? error.severity : "error",
      context: isAppException(error) ? scrub(error.context) : undefined,
      componentStack: info.componentStack,
    };
    // eslint-disable-next-line no-console
    console.error("[UIErrorBoundary]", safeStringify(payload));
    this.props.onError?.(error, info);
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(error, this.reset);
    return (
      <div role="alert" className="p-6 text-sm">
        <p className="font-semibold">Something went wrong.</p>
        <p className="text-muted-foreground mt-1">
          {isAppException(error) ? error.userMessage : "An unexpected error occurred."}
        </p>
        <button
          className="mt-3 underline"
          onClick={this.reset}
          type="button"
        >
          Try again
        </button>
      </div>
    );
  }
}
