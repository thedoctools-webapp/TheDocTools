import { LogOut, User, LayoutDashboard, Shield, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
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
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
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
          "w-full transition-all duration-200",
          scrolled
            ? "border-b bg-background/80 backdrop-blur-xl shadow-xs"
            : "border-b border-transparent bg-background/40 backdrop-blur-sm"
        )}
      >
        <div className="container flex h-16 items-center justify-between gap-3">
          {/* LEFT */}
          <div className="flex items-center gap-1">
            <Link to="/" className="flex shrink-0 items-center gap-1.5 pr-2">
              <span className="font-display text-xl font-bold tracking-tight text-foreground">
                Doc<span className="text-primary">Tools</span>
              </span>
            </Link>
            <div className="hidden lg:block">
              <MegaMenu />
            </div>
            <Link
              to="/pricing"
              className={cn(
                "hidden h-9 items-center rounded-full px-3 text-sm font-medium transition-colors lg:inline-flex",
                isActive("/pricing") ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Pricing
            </Link>
            <Link
              to="/docs"
              className={cn(
                "hidden h-9 items-center rounded-full px-3 text-sm font-medium transition-colors lg:inline-flex",
                isActive("/docs") ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Docs
            </Link>
          </div>

          {/* CENTER: search */}
          <button
            onClick={openPalette}
            className="hidden h-9 w-full max-w-xs items-center gap-2 rounded-full border bg-card px-4 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground md:flex"
            aria-label="Search tools"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="flex-1 text-left">Search tools...</span>
            <kbd className="hidden items-center gap-0.5 rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-flex">
              ⌘K
            </kbd>
          </button>

          {/* RIGHT */}
          <div className="hidden items-center gap-2 lg:flex">
            <ThemeSwitcher />
            {user && <NotificationsBell />}

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-9 gap-2 px-1.5">
                    <Avatar className="h-7 w-7">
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
                <Button size="sm" className="h-9 text-xs" asChild>
                  <Link to="/register">Get started</Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile right cluster */}
          <div className="flex items-center gap-1 lg:hidden">
            <button
              onClick={openPalette}
              className="flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-accent md:hidden"
              aria-label="Search tools"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="hidden md:block">
              <ThemeSwitcher />
            </div>
            <MobileNavSheet />
          </div>
        </div>
      </header>
    </div>
  );
};

export default Header;
