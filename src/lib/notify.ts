// Wave F - Central toast helper with a standardized severity hierarchy.
// Wraps sonner so every toast in the app uses the same tone, duration,
// and description formatting. Pages import from here instead of sonner
// directly to keep the notification vocabulary consistent.
import { toast as sonner, type ExternalToast } from "sonner";

type Options = ExternalToast & { description?: React.ReactNode };

const durations = {
  info: 4000,
  success: 3500,
  warning: 5000,
  danger: 6000,
  progress: 60_000,
};

export const notify = {
  info: (title: string, opts?: Options) => sonner.info(title, { duration: durations.info, ...opts }),
  success: (title: string, opts?: Options) => sonner.success(title, { duration: durations.success, ...opts }),
  warning: (title: string, opts?: Options) => sonner.warning(title, { duration: durations.warning, ...opts }),
  danger: (title: string, opts?: Options) =>
    sonner.error(title, { duration: durations.danger, ...opts }),
  progress: (title: string, promise: Promise<unknown>, opts?: {
    loading?: string;
    success?: string;
    error?: string;
  }) =>
    sonner.promise(promise, {
      loading: opts?.loading ?? title,
      success: opts?.success ?? "Done",
      error: opts?.error ?? "Failed",
    }),
  dismiss: (id?: string | number) => sonner.dismiss(id),
};

export type Notify = typeof notify;
