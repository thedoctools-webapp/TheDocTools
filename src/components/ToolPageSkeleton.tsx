// R14 | Tool-page-shaped Suspense skeleton. Matches the ToolPageLayout
// silhouette (breadcrumb strip, hero title/description, action workspace,
// related tools rail) so lazy-loaded tool routes shimmer into their real
// layout instead of the generic full-page skeleton, which cuts perceived
// TTI on slow networks.
import { Skeleton } from "@/components/ui/skeleton";

const ToolPageSkeleton = () => (
  <div className="flex min-h-dvh flex-col bg-background" aria-busy="true" aria-live="polite">
    <div className="sticky top-0 z-40 h-14 border-b bg-background/80 backdrop-blur-md" />
    <main className="flex-1">
      <div className="container max-w-5xl py-6">
        {/* Breadcrumb */}
        <div className="mb-6 flex items-center gap-2">
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-3 w-3 rounded-full" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-3 rounded-full" />
          <Skeleton className="h-3 w-24" />
        </div>

        {/* Hero */}
        <div className="mb-8 space-y-3">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <Skeleton className="h-8 w-64" />
          </div>
          <Skeleton className="h-4 w-full max-w-2xl" />
          <Skeleton className="h-4 w-3/4 max-w-xl" />
        </div>

        {/* Workspace card */}
        <div className="rounded-xl border bg-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-9 w-28 rounded-md" />
          </div>
          <Skeleton className="h-64 w-full rounded-lg" />
          <div className="mt-4 flex gap-2">
            <Skeleton className="h-10 w-32 rounded-md" />
            <Skeleton className="h-10 w-24 rounded-md" />
          </div>
        </div>

        {/* Related rail */}
        <div className="mt-10 space-y-3">
          <Skeleton className="h-5 w-40" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Skeleton className="h-20 rounded-lg" />
            <Skeleton className="h-20 rounded-lg" />
            <Skeleton className="h-20 rounded-lg" />
            <Skeleton className="h-20 rounded-lg" />
          </div>
        </div>
      </div>
    </main>
  </div>
);

export default ToolPageSkeleton;
