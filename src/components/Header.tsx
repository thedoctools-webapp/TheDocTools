import { PAID_PLANS_VISIBLE } from "@/lib/paidPlans";
import { LogOut, User, LayoutDashboard, Shield, Search, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { ThemeSwitcher } from "./ThemeSwitcher";
import NotificationsBell from "./NotificationsBell";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import MegaMenu from "./MegaMenu";
import MobileNavSheet from "./MobileNavSheet";
import BrandMark from "./BrandMark";

const NAV_LINKS: { label: string; to: string; match?: (p: string) => boolean }[] = [
  { label: "All Tools", to: "/tools", match: (p) => p === "/tools" || p.startsWith("/tools/") },
  { label: "Canvas", to: "/workspace", match: (p) => p.startsWith("/workspace") },
  ...(PAID_PLANS_VISIBLE ? [{ label: "Pricing", to: "/pricing" }] : []),
  { label: "Docs", to: "/docs", match: (p) => p.startsWith("/docs") },
  { label: "Blog", to: "/blog", match: (p) => p.startsWith("/blog") },
];

const Header = () => {
  const [scrolled, setScrolled] = useState(false);
  const { user, profile, signOut } = useAuth();
  const { isAdmin } = useUserRole();
  const navigate = useNavigate();
  const location = useLocation();
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const shortcutLabel = useMemo(() => {
    if (typeof navigator === "undefined") return "Ctrl K";
    const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || "");
    return isMac ? "⌘K" : "Ctrl K";
  }, []);

  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || "?";

  // IntersectionObserver-based scroll detection = zero re-renders per pixel.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => setScrolled(!entry.isIntersecting),
      { threshold: 0, rootMargin: "0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const openPalette = () => {
    const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || "");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: isMac, ctrlKey: !isMac }));
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const isActive = (link: (typeof NAV_LINKS)[number]) =>
    link.match ? link.match(location.pathname) : location.pathname === link.to;

  return (
    <>
      {/* Skip link | first tabbable element, jumps focus past nav to <main> */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      {/* Scroll sentinel — sits above the header so IO can flip scrolled state */}
      <div ref={sentinelRef} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 h-2 w-full" />

      <div className="sticky top-0 z-50">

        <header
          data-scrolled={scrolled ? "true" : "false"}
          className={cn(
            "group/header relative w-full transition-[background-color,border-color,box-shadow] duration-300",
            scrolled
              ? "border-b border-border/60 bg-background/85 backdrop-blur-2xl supports-[backdrop-filter]:bg-background/70 shadow-[0_1px_0_0_hsl(var(--border)/0.5),0_10px_30px_-18px_hsl(var(--foreground)/0.15)]"
              : "border-b border-transparent bg-background/60 backdrop-blur-xl",
          )}
        >
          {/* Ultra-thin gradient hairline on scroll for premium feel */}
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0 transition-opacity duration-300",
              "bg-[linear-gradient(90deg,transparent_0%,hsl(var(--primary)/0.35)_50%,transparent_100%)]",
              scrolled && "opacity-100",
            )}
          />

          <div
            className={cn(
              "container grid items-center gap-3 transition-[height] duration-300",
              "grid-cols-[auto_1fr_auto]",
              scrolled ? "h-14" : "h-16",
            )}
          >
            {/* LEFT — Brand */}
            <BrandMark size={scrolled ? "sm" : "md"} className="shrink-0" />

            {/* CENTER — Nav */}
            <TooltipProvider delayDuration={200}>
              <nav className="hidden lg:flex items-center justify-center gap-0.5" aria-label="Primary">
                <MegaMenu />
                {NAV_LINKS.map((l) => {
                  const active = isActive(l);
                  return (
                    <Link
                      key={l.to}
                      to={l.to}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                        active
                          ? "text-foreground"
                          : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
                      )}
                    >
                      <span className="relative z-10">{l.label}</span>
                      {active && (
                        <>
                          <span className="absolute inset-0 rounded-full bg-accent" aria-hidden="true" />
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-3 -bottom-[9px] h-[2px] rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.55)]"
                          />
                        </>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </TooltipProvider>

            {/* RIGHT (desktop) */}
            <TooltipProvider delayDuration={200}>
              <div className="hidden items-center gap-1.5 lg:flex">
                <button
                  onClick={openPalette}
                  className={cn(
                    "group/search inline-flex h-9 items-center gap-2 rounded-full border border-border/70 bg-card/60 px-3 text-xs text-muted-foreground",
                    "transition-all hover:border-primary/40 hover:text-foreground hover:bg-card",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  )}
                  aria-label={`Search tools (${shortcutLabel})`}
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden lg:inline">Search tools</span>
                  <kbd className="hidden items-center gap-0.5 rounded border border-border/60 bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline-flex">
                    {shortcutLabel}
                  </kbd>
                </button>

                <div className="mx-1 hidden h-5 w-px bg-border/60 lg:block" aria-hidden="true" />

                <Tooltip>
                  <TooltipTrigger asChild>
                    <div><ThemeSwitcher /></div>
                  </TooltipTrigger>
                  <TooltipContent>Theme</TooltipContent>
                </Tooltip>

                {user && <NotificationsBell />}

                {user ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-9 gap-2 px-1.5" aria-label="Account menu">
                        <Avatar className="h-7 w-7 ring-1 ring-border">
                          <AvatarImage src={profile?.avatar_url || ""} />
                          <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
                        </Avatar>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuLabel className="truncate">
                        <div className="text-xs font-medium text-foreground">
                          {profile?.full_name || "Account"}
                        </div>
                        <div className="truncate text-[11px] font-normal text-muted-foreground">
                          {user.email}
                        </div>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link to="/dashboard" className="flex items-center gap-2">
                          <LayoutDashboard className="h-4 w-4" /> Dashboard
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to="/profile" className="flex items-center gap-2">
                          <User className="h-4 w-4" /> Profile
                        </Link>
                      </DropdownMenuItem>
                      {isAdmin && (
                        <DropdownMenuItem asChild>
                          <Link to="/admin" className="flex items-center gap-2">
                            <Shield className="h-4 w-4" /> Admin Panel
                          </Link>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={handleSignOut} className="flex items-center gap-2">
                        <LogOut className="h-4 w-4" /> Sign Out
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <>
                    <Button variant="ghost" size="sm" className="h-9 rounded-full px-3 text-xs font-medium" asChild>
                      <Link to="/login">Sign in</Link>
                    </Button>
                    <Button
                      size="sm"
                      className={cn(
                        "group/cta h-9 rounded-full px-4 text-xs font-semibold",
                        "bg-[linear-gradient(135deg,hsl(var(--primary))_0%,hsl(var(--primary)/0.85)_100%)]",
                        "shadow-[0_6px_18px_-6px_hsl(var(--primary)/0.65),inset_0_1px_0_0_hsl(0_0%_100%/0.2)]",
                        "hover:shadow-[0_10px_24px_-8px_hsl(var(--primary)/0.75),inset_0_1px_0_0_hsl(0_0%_100%/0.25)]",
                        "transition-all",
                      )}
                      asChild
                    >
                      <Link to="/register" className="inline-flex items-center gap-1">
                        Get started
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover/cta:translate-x-0.5" />
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </TooltipProvider>

            {/* Mobile right cluster */}
            <div className="col-start-3 flex items-center gap-1 lg:hidden">
              <button
                onClick={openPalette}
                className="flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-full text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Search tools"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
              {!user && (
                <Button
                  size="sm"
                  asChild
                  className="hidden h-9 rounded-full bg-primary px-3 text-[11px] font-semibold shadow-sm min-[380px]:inline-flex"
                >
                  <Link to="/register">Get started</Link>
                </Button>
              )}
              <MobileNavSheet />
            </div>
          </div>
        </header>
      </div>
    </>
  );
};

export default Header;
