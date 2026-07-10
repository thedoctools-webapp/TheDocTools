import { LogOut, User, LayoutDashboard, Shield, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import AnnouncementBar from "./AnnouncementBar";
import MegaMenu from "./MegaMenu";
import MobileNavSheet from "./MobileNavSheet";

const Header = () => {
  const [scrolled, setScrolled] = useState(false);
  const { user, profile, signOut } = useAuth();
  const { isAdmin } = useUserRole();
  const navigate = useNavigate();
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path;

  const shortcutLabel = useMemo(() => {
    if (typeof navigator === "undefined") return "Ctrl K";
    const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || "");
    return isMac ? "⌘K" : "Ctrl K";
  }, []);

  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || "?";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const openPalette = () => {
    const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || "");
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", metaKey: isMac, ctrlKey: !isMac }),
    );
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <div className="sticky top-0 z-50">
      <AnnouncementBar />
      <header
        className={cn(
          "w-full transition-all duration-300",
          scrolled
            ? "border-b border-border/60 bg-background/70 backdrop-blur-2xl shadow-[0_1px_0_0_hsl(var(--border)/0.4),0_8px_24px_-12px_hsl(var(--foreground)/0.12)]"
            : "border-b border-transparent bg-background/50 backdrop-blur-xl"
        )}
      >
        <div className={cn(
          "container grid items-center gap-4 transition-[height] duration-300",
          "grid-cols-[auto_1fr_auto]",
          scrolled ? "h-14" : "h-16"
        )}>
          {/* LEFT — Brand */}
          <Link to="/" className="flex shrink-0 items-center gap-1.5" aria-label="DocTools home">
            <span className="font-display text-xl font-bold tracking-tight text-foreground">
              Doc<span className="text-primary">Tools</span>
            </span>
          </Link>

          {/* CENTER — Nav (desktop) */}
          <nav className="hidden md:flex items-center justify-center gap-1">
            <MegaMenu />
            <Link
              to="/pricing"
              aria-current={isActive("/pricing") ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                isActive("/pricing") ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
              )}
            >
              Pricing
            </Link>
            <Link
              to="/docs"
              aria-current={isActive("/docs") ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                isActive("/docs") ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
              )}
            >
              Docs
            </Link>
            <Link
              to="/blog"
              aria-current={isActive("/blog") ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                isActive("/blog") ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
              )}
            >
              Blog
            </Link>
          </nav>

          {/* RIGHT (desktop) */}
          <div className="hidden items-center gap-1.5 md:flex">
            <button
              onClick={openPalette}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-border/70 bg-card/60 px-3 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`Search tools (${shortcutLabel})`}
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">Search</span>
              <kbd className="hidden items-center gap-0.5 rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground lg:inline-flex">
                {shortcutLabel}
              </kbd>
            </button>

            <ThemeSwitcher />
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
                <DropdownMenuContent align="end" className="w-48">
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
                <Button variant="ghost" size="sm" className="h-9 text-xs" asChild>
                  <Link to="/login">Login</Link>
                </Button>
                <Button size="sm" className="h-9 rounded-full px-4 text-xs shadow-sm" asChild>
                  <Link to="/register">Get started</Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile right cluster */}
          <div className="col-start-3 flex items-center gap-1 md:hidden">
            <button
              onClick={openPalette}
              className="flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Search tools"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <MobileNavSheet />
          </div>
        </div>
      </header>
    </div>
  );
};

export default Header;
