// Phase 2 - Utility bar. Renders above the main header on md+ with trust
// signals (SOC 2 / GDPR), status link, and a dismissible close button
// persisted via localStorage so returning visitors don't re-see it.
import { ENTERPRISE_CONTACT_PATH } from "@/lib/paidPlans";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, X, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "doctools-utility-bar-dismissed-v1";

const UtilityBar = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(STORAGE_KEY) !== "1");
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try { localStorage.setItem(STORAGE_KEY, "1"); } catch { /* ignore */ }
    setVisible(false);
  };

  return (
    <div
      className={cn(
        "hidden md:block w-full border-b bg-muted/40 text-[11px] text-muted-foreground"
      )}
      role="region"
      aria-label="Trust and status information"
    >
      <div className="container flex h-8 items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3 w-3 text-primary" aria-hidden="true" />
            SOC 2 | GDPR ready | Client-side processing
          </span>
          <Link
            to="/status"
            className="hidden lg:inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
          >
            <Activity className="h-3 w-3" aria-hidden="true" />
            All systems operational
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/trust" className="hover:text-foreground transition-colors">Trust</Link>
          <Link to={ENTERPRISE_CONTACT_PATH} className="hidden lg:inline hover:text-foreground transition-colors">
            Enterprise
          </Link>
          <button
            onClick={dismiss}
            aria-label="Dismiss trust bar"
            className="inline-flex h-5 w-5 items-center justify-center rounded hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default UtilityBar;
