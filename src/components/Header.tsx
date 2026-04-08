import { Menu, X, ChevronDown, LogOut, User, LayoutDashboard, Shield, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useNavigate } from "react-router-dom";
import { useState, useMemo, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { categories, allTools } from "@/lib/toolCategories";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";

// Group categories into mega menu sections
const megaMenuSections = [
  {
    label: "PDF Tools",
    match: ["Organize PDF", "Optimize PDF", "Convert to PDF", "Convert from PDF", "Edit PDF", "PDF Security", "Advanced PDF", "PDF Batch", "PDF Viewer", "PDF Analysis"],
  },
  {
    label: "Image",
    match: ["Image Conversion", "Image Editing", "Image Optimization", "Image Utilities", "Image Effects", "Advanced Image"],
  },
  {
    label: "Office",
    match: ["Word Tools", "Excel Tools", "PowerPoint Tools", "Text Tools"],
  },
  {
    label: "Developer",
    match: ["JSON Tools", "Encoding Tools", "Code Formatters", "Hash & Security", "Text Processing", "Web Utilities", "Advanced Developer", "SEO Tools"],
  },
  {
    label: "Generators",
    match: ["Generators", "Converters", "UI / Design Tools", "CSS Generators"],
  },
  {
    label: "Calculators",
    match: ["Calculators", "Advanced Calculators", "Text Utilities", "Misc Utilities", "Social Tools", "System Tools"],
  },
];

const Header = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchIndex, setSearchIndex] = useState(-1);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { user, profile, signOut } = useAuth();
  const { isAdmin } = useUserRole();
  const navigate = useNavigate();

  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || "?";

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return allTools
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.includes(q))
      )
      .slice(0, 8);
  }, [searchQuery]);

  // Close search on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSearchIndex((i) => Math.min(i + 1, searchResults.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSearchIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && searchIndex >= 0 && searchResults[searchIndex]) {
      navigate(searchResults[searchIndex].href);
      setSearchOpen(false);
      setSearchQuery("");
    } else if (e.key === "Escape") {
      setSearchOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md">
      <div className="container flex h-14 items-center justify-between gap-2">
        <Link to="/" className="flex items-center gap-1.5 shrink-0">
          <span className="font-display text-xl font-bold text-foreground">
            Doc<span className="text-primary">Tools</span>
          </span>
        </Link>

        {/* Desktop Navigation - Mega Menu */}
        <nav className="hidden items-center gap-1 lg:flex">
          <NavigationMenu>
            <NavigationMenuList>
              {megaMenuSections.map((section) => {
                const sectionCats = categories.filter((c) =>
                  section.match.includes(c.label)
                );
                const popularTools = sectionCats
                  .flatMap((c) => c.tools)
                  .filter((t) => t.isPopular)
                  .slice(0, 4);

                return (
                  <NavigationMenuItem key={section.label}>
                    <NavigationMenuTrigger className="bg-transparent text-xs font-medium text-muted-foreground hover:text-foreground px-2.5 py-1.5 h-8">
                      {section.label}
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>
                      <div className="w-[680px] p-5">
                        {/* Popular row */}
                        {popularTools.length > 0 && (
                          <div className="mb-4 pb-3 border-b">
                            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
                              Popular
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {popularTools.map((tool) => {
                                const Icon = tool.icon;
                                const cssVar = `--${tool.colorClass.replace("bg-", "")}`;
                                return (
                                  <Link
                                    key={tool.href}
                                    to={tool.href}
                                    className="inline-flex items-center gap-1.5 rounded-full border bg-accent/50 px-3 py-1 text-xs font-medium text-foreground hover:bg-primary/10 hover:border-primary/30 transition-colors"
                                  >
                                    <Icon className="h-3 w-3" style={{ color: `hsl(var(${cssVar}))` }} />
                                    {tool.title}
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {/* Columns */}
                        <div className="grid grid-cols-3 gap-x-6 gap-y-4 max-h-[60vh] overflow-y-auto">
                          {sectionCats.map((cat) => (
                            <div key={cat.label}>
                              <h4 className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                {cat.label}
                              </h4>
                              <ul className="space-y-0.5">
                                {cat.tools.map((tool) => {
                                  const Icon = tool.icon;
                                  const cssVar = `--${tool.colorClass.replace("bg-", "")}`;
                                  return (
                                    <li key={tool.href}>
                                      <Link
                                        to={tool.href}
                                        className="group/mi flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
                                      >
                                        <Icon
                                          className="h-3.5 w-3.5 shrink-0"
                                          strokeWidth={1.8}
                                          style={{ color: `hsl(var(${cssVar}))` }}
                                        />
                                        <span className="truncate">{tool.title}</span>
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>
                    </NavigationMenuContent>
                  </NavigationMenuItem>
                );
              })}
            </NavigationMenuList>
          </NavigationMenu>
        </nav>

        {/* Desktop Search + Actions */}
        <div className="hidden items-center gap-2 lg:flex">
          <div ref={searchRef} className="relative">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={inputRef}
                placeholder="Search tools..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                  setSearchIndex(-1);
                }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={handleSearchKeyDown}
                className="h-8 w-48 pl-8 text-xs bg-muted/50 border-border focus:w-64 transition-all"
              />
            </div>
            {searchOpen && searchResults.length > 0 && (
              <div className="absolute right-0 top-full mt-1 w-72 rounded-xl border bg-popover p-2 shadow-xl animate-fade-in-up z-50">
                {searchResults.map((tool, i) => {
                  const Icon = tool.icon;
                  const cssVar = `--${tool.colorClass.replace("bg-", "")}`;
                  return (
                    <Link
                      key={tool.href}
                      to={tool.href}
                      onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                        i === searchIndex ? "bg-accent text-foreground" : "text-foreground/80 hover:bg-accent"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" style={{ color: `hsl(var(${cssVar}))` }} />
                      <div className="min-w-0">
                        <div className="truncate font-medium text-xs">{tool.title}</div>
                        <div className="truncate text-[10px] text-muted-foreground">{tool.description}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
          <ThemeSwitcher />
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2 h-8">
                  <Avatar className="h-6 w-6">
                    <AvatarImage src={profile?.avatar_url || ""} />
                    <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
                  </Avatar>
                  <span className="max-w-[100px] truncate text-xs">
                    {profile?.full_name || user.email}
                  </span>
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
              <Button variant="ghost" size="sm" className="h-8 text-xs" asChild>
                <Link to="/login">Login</Link>
              </Button>
              <Button size="sm" className="h-8 text-xs" asChild>
                <Link to="/register">Register</Link>
              </Button>
            </>
          )}
        </div>

        {/* Mobile */}
        <div className="flex items-center gap-2 lg:hidden">
          <ThemeSwitcher />
          <Button variant="ghost" size="sm" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 top-14 bg-black/20 z-40 lg:hidden" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* Mobile Menu */}
      <div
        className={cn(
          "absolute left-0 right-0 top-14 max-h-[80vh] overflow-y-auto bg-background/98 backdrop-blur-xl border-b shadow-xl transition-all duration-300 ease-out lg:hidden z-50",
          mobileMenuOpen ? "opacity-100 visible translate-y-0" : "opacity-0 invisible -translate-y-2 pointer-events-none"
        )}
        onTouchStart={(e) => {
          const touch = e.touches[0];
          (e.currentTarget as any)._touchStartY = touch.clientY;
        }}
        onTouchEnd={(e) => {
          const startY = (e.currentTarget as any)._touchStartY;
          const endY = e.changedTouches[0].clientY;
          if (startY - endY > 80) setMobileMenuOpen(false);
        }}
      >
        <div className="container py-4">
          {/* Mobile Search */}
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search tools..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setSearchOpen(true); }}
              className="pl-10"
            />
          </div>
          {searchOpen && searchQuery.trim() && searchResults.length > 0 && (
            <div className="mb-3 space-y-1 rounded-lg border p-2">
              {searchResults.slice(0, 5).map((tool) => {
                const Icon = tool.icon;
                return (
                  <Link
                    key={tool.href}
                    to={tool.href}
                    onClick={() => { setMobileMenuOpen(false); setSearchQuery(""); }}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tool.title}
                  </Link>
                );
              })}
            </div>
          )}
          <nav className="flex flex-col gap-1">
            {megaMenuSections.map((section) => {
              const sectionCats = categories.filter((c) =>
                section.match.includes(c.label)
              );
              return (
                <Collapsible key={section.label}>
                  <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md px-2 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                    {section.label}
                    <ChevronDown className="h-4 w-4" />
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="ml-2 space-y-2 border-l border-border pl-3 pt-1 pb-2">
                      {sectionCats.map((cat) => (
                        <div key={cat.label}>
                          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1 px-2">
                            {cat.label}
                          </p>
                          {cat.tools.map((tool) => {
                            const Icon = tool.icon;
                            return (
                              <Link
                                key={tool.href}
                                to={tool.href}
                                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:text-foreground"
                                onClick={() => setMobileMenuOpen(false)}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                {tool.title}
                              </Link>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
            <div className="flex flex-col gap-2 pt-2 border-t mt-2">
              {user ? (
                <>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)}>Dashboard</Link>
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => { handleSignOut(); setMobileMenuOpen(false); }}>
                    Sign Out
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/login" onClick={() => setMobileMenuOpen(false)}>Login</Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link to="/register" onClick={() => setMobileMenuOpen(false)}>Register</Link>
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Header;
