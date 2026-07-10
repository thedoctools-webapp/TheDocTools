import { Link, useNavigate } from "react-router-dom";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { Menu, Search, ArrowRight } from "lucide-react";
import { useState } from "react";
import { allTools, filterCategories } from "@/lib/toolCategories";
import { useRecentTools } from "@/hooks/useRecentTools";

const PRIMARY_LINKS = [
  { label: "All Tools", href: "/#tools" },
  { label: "Pricing", href: "/pricing" },
  { label: "Docs", href: "/docs" },
  { label: "Blog", href: "/blog" },
];


const MobileNavSheet = () => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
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

  const cats = filterCategories.filter((f) => f.value !== "all" && f.value !== "popular").slice(0, 8);
  const recentTools = recentHrefs
    .map((href) => allTools.find((t) => t.href === href))
    .filter(Boolean)
    .slice(0, 4) as typeof allTools;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          aria-label="Open navigation menu"
          className="flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-full text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full max-w-sm p-0 sm:max-w-md">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="text-left text-base">
            Doc<span className="text-primary">Tools</span>
          </SheetTitle>
        </SheetHeader>

        <div className="flex h-[calc(100dvh-65px)] flex-col overflow-y-auto">
          <form onSubmit={submitSearch} className="border-b p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search tools..."
                className="h-10 pl-9"
              />
            </div>
          </form>

          <nav className="flex flex-col gap-0.5 p-2">
            {PRIMARY_LINKS.map((l) => (
              <Link
                key={l.href}
                to={l.href}
                onClick={close}
                className="flex min-h-[48px] items-center justify-between rounded-lg px-3 py-3 text-sm font-medium text-foreground hover:bg-accent"
              >
                {l.label}
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              </Link>
            ))}
          </nav>

          <div className="px-2">
            <Accordion type="single" collapsible>
              <AccordionItem value="cats" className="border-none">
                <AccordionTrigger className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent hover:no-underline">
                  Browse categories
                </AccordionTrigger>
                <AccordionContent className="pb-1">
                  <div className="flex flex-col gap-0.5 pl-2">
                    {cats.map((c) => (
                      <Link
                        key={c.value}
                        to={`/?category=${c.value}#tools`}
                        onClick={close}
                        className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        {c.label}
                      </Link>
                    ))}
          </div>

          {recentTools.length > 0 && (
            <div className="border-t px-4 py-3">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Recent tools
              </div>
              <div className="flex flex-col gap-0.5">
                {recentTools.map((t) => {
                  const Icon = t.icon;
                  return (
                    <Link
                      key={t.href}
                      to={t.href}
                      onClick={close}
                      className="flex min-h-[44px] items-center gap-2.5 rounded-md px-2 py-2 text-sm text-foreground hover:bg-accent"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">{t.title}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>

          <div className="mt-auto border-t p-4">
            {user ? (
              <div className="flex flex-col gap-1.5">
                <Button asChild variant="outline" size="sm" onClick={close}>
                  <Link to="/dashboard">Dashboard</Link>
                </Button>
                <Button asChild variant="ghost" size="sm" onClick={close}>
                  <Link to="/profile">Profile</Link>
                </Button>
                {isAdmin && (
                  <Button asChild variant="ghost" size="sm" onClick={close}>
                    <Link to="/admin">Admin Panel</Link>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await signOut();
                    close();
                    navigate("/");
                  }}
                >
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Button asChild variant="outline" className="flex-1" onClick={close}>
                  <Link to="/login">Login</Link>
                </Button>
                <Button asChild className="flex-1" onClick={close}>
                  <Link to="/register">Sign up</Link>
                </Button>
              </div>
            )}
            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Theme</span>
              <ThemeSwitcher />
            </div>
            <p className="mt-3 text-center text-[10px] text-muted-foreground/70">
              {allTools.length}+ tools | Free | No signup
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default MobileNavSheet;
