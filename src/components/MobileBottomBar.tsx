// Phone-only bottom action bar: one-hand access to home, search,
// favourites, recent tools and account. Hidden from md up and on the
// dashboard shell, which has its own navigation.
import { Link, useLocation } from "react-router-dom";
import { Home, Search, Star, History, User } from "lucide-react";
import { cn } from "@/lib/utils";

const openSearch = () => {
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: isMac, ctrlKey: !isMac }));
};

const items = [
  { to: "/", label: "Home", icon: Home },
  { to: null, label: "Search", icon: Search },
  { to: "/dashboard/favorites", label: "Favourites", icon: Star },
  { to: "/dashboard/recent", label: "Recent", icon: History },
  { to: "/dashboard/account", label: "Account", icon: User },
] as const;

export default function MobileBottomBar() {
  const { pathname } = useLocation();
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) return null;
  return (
    <>
      <div aria-hidden="true" className="h-16 md:hidden" />
      <nav
        aria-label="Quick actions"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="grid grid-cols-5">
          {items.map(({ to, label, icon: Icon }) => {
            const active = to !== null && (to === "/" ? pathname === "/" : pathname.startsWith(to));
            const cls = cn(
              "flex min-h-[56px] w-full flex-col items-center justify-center gap-1 text-[11px] font-medium",
              active ? "text-foreground" : "text-muted-foreground",
            );
            return (
              <li key={label}>
                {to === null ? (
                  <button type="button" onClick={openSearch} className={cls}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {label}
                  </button>
                ) : (
                  <Link to={to} className={cls} aria-current={active ? "page" : undefined}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {label}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
