// Small shared pieces for the dashboard pages. Tokens only, no new colours.
export const PageHeading = ({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{title}</h1>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
    </div>
    {actions}
  </div>
);

export const EmptyState = ({ title, hint }: { title: string; hint?: string }) => (
  <div className="rounded-xl border border-dashed bg-card/40 p-8 text-center">
    <p className="font-medium text-foreground">{title}</p>
    {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
  </div>
);

export const Panel = ({
  title,
  children,
  actions,
}: {
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) => (
  <section className="rounded-xl border bg-card">
    <header className="flex items-center justify-between gap-2 border-b px-4 py-3">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {actions}
    </header>
    <div className="p-4">{children}</div>
  </section>
);

export const prettySlug = (slug: string) =>
  slug.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
