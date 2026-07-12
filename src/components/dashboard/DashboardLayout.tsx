// Passthrough shell kept after legacy dashboard removal so remaining admin
// and search surfaces keep rendering while the new enterprise shell is built.
const DashboardLayout = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-dvh bg-background">
    <main className="p-6">{children}</main>
  </div>
);

export default DashboardLayout;
