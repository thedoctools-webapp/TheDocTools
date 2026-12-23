import { PAID_PLANS_VISIBLE } from "@/lib/paidPlans";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import {
  Menu,
  Search,
  ArrowRight,
  Sparkles,
  LayoutDashboard,
  User,
  Shield,
  LogOut,
  History,
} from "lucide-react";
import { useState } from "react";
import { allTools, filterCategories } from "@/lib/toolCategories";
import { useRecentTools } from "@/hooks/useRecentTools";
import BrandMark from "@/components/BrandMark";

const PRIMARY_LINKS = [
  { label: "All Tools", href: "/tools" },
  ...(PAID_PLANS_VISIBLE ? [{ label: "Pricing", href: "/pricing" }] : []),
  { label: "Docs", href: "/docs" },
  { label: "Blog", href: "/blog" },
  { label: "Changelog", href: "/changelog" },
];

const MobileNavSheet = () => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, signOut } = useAuth();
  const { isAdmin } = useUserRole();
  const { recentHrefs } = useRecentTools();

  const close = () => setOpen(false);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    navigate(`/search?q=${encodeURIComponent(q.trim())}`);
    close();
  };

  const cats = filterCategories.filter((f) => f.value !== "all" && f.value !== "popular").slice(0, 10);
  const recentTools = recentHrefs
    .map((href) => allTools.find((t) => t.href === href))
    .filter(Boolean)
    .slice(0, 4) as typeof allTools;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          aria-label="Open navigation menu"
          className="flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-full text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="z-[70] w-full max-w-sm p-0 sm:max-w-md">
        <SheetHeader className="border-b px-4 py-3">
          <SheetTitle className="sr-only">Navigation menu</SheetTitle>
          <SheetDescription className="sr-only">Find tools, browse categories and choose your theme.</SheetDescription>
          <BrandMark size="sm" />
        </SheetHeader>

        <div className="flex h-[calc(100dvh-57px)] flex-col overflow-y-auto">
          {/* Search */}
          <form onSubmit={submitSearch} className="border-b p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search tools…"
                className="h-11 pl-9"
                aria-label="Search tools"
              />
            </div>
          </form>

          {/* Primary CTAs */}
          {!user && (
            <div className="border-b p-3 flex gap-2">
              <Button asChild variant="outline" className="flex-1 h-11" onClick={close}>
                <Link to="/login">Sign in</Link>
              </Button>
              <Button asChild className="flex-1 h-11 rounded-md" onClick={close}>
                <Link to="/register" className="inline-flex items-center justify-center gap-1">
                  Get started <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          )}

          {/* Recent tools */}
          {recentTools.length > 0 && (
            <div className="border-b p-3">
              <div className="mb-2 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                <History className="h-3 w-3" /> Recent
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentTools.map((t) => {
                  const Icon = t.icon;
                  return (
                    <Link
                      key={t.href}
                      to={t.href}
                      onClick={close}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-border/70 bg-card px-2.5 text-xs text-foreground hover:border-primary/40"
                    >
                      <Icon className="h-3.5 w-3.5 text-primary" />
                      <span className="truncate max-w-[110px]">{t.title}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Nav */}
          <nav className="flex flex-col gap-0.5 p-2" aria-label="Primary">
            {PRIMARY_LINKS.map((l) => (
              <Link
                key={l.href}
                to={l.href}
                onClick={close}
                aria-current={pathname === l.href ? "page" : undefined}
                className="flex min-h-[48px] items-center justify-between rounded-lg px-3 text-sm font-medium text-foreground hover:bg-accent aria-[current=page]:bg-accent"
              >
                {l.label}
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              </Link>
            ))}
          </nav>

          {/* Categories accordion */}
          <div className="border-t px-2 py-1">
            <Accordion type="single" collapsible>
              <AccordionItem value="cats" className="border-none">
                <AccordionTrigger className="min-h-[48px] rounded-lg px-3 text-sm font-medium hover:bg-accent hover:no-underline">
                  Browse categories
                </AccordionTrigger>
                <AccordionContent className="pb-1">
                  <div className="flex flex-col gap-0.5 pl-2">
                    {cats.map((c) => (
                      <Link
                        key={c.value}
                        to={`/tools?cat=${c.value}`}
                        onClick={close}
                        className="min-h-[40px] rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        {c.label}
                      </Link>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>

          {/* Account block */}
          {user && (
            <div className="border-t p-2">
              <Link
                to="/profile"
                onClick={close}
                className="flex min-h-[48px] items-center gap-2 rounded-lg px-3 text-sm text-foreground hover:bg-accent"
              >
                <User className="h-4 w-4" /> Profile
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={close}
                  className="flex min-h-[48px] items-center gap-2 rounded-lg px-3 text-sm text-foreground hover:bg-accent"
                >
                  <Shield className="h-4 w-4" /> Admin
                </Link>
              )}
              <button
                onClick={async () => {
                  await signOut();
                  close();
                  navigate("/");
                }}
                className="flex min-h-[48px] w-full items-center gap-2 rounded-lg px-3 text-sm text-foreground hover:bg-accent"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          )}

          {/* Sticky footer */}
          <div className="mt-auto border-t p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
                </span>
                Free tools | no signup required
              </span>
              <ThemeSwitcher />
            </div>
            <p className="mt-2 flex items-center justify-center gap-1 text-center text-[10px] text-muted-foreground">
              <Sparkles className="h-2.5 w-2.5" />
              {allTools.length}+ tools · Free · Private
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default MobileNavSheet;
