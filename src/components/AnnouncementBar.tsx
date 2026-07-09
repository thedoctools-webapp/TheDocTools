import { X, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const KEY = "doctools-announcement-dismissed-v1";
const MESSAGE = "New: 380+ tools now live | Browse the full directory";
const HREF = "/#tools";

const AnnouncementBar = () => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setShow(!localStorage.getItem(KEY));
  }, []);

  if (!show) return null;

  return (
    <div className="relative bg-gradient-primary text-primary-foreground">
      <div className="container flex h-9 items-center justify-center gap-2 text-xs font-medium">
        <Sparkles className="h-3.5 w-3.5 shrink-0" />
        <Link to={HREF} className="truncate hover:underline">
          {MESSAGE}
        </Link>
      </div>
      <button
        onClick={() => {
          localStorage.setItem(KEY, "1");
          setShow(false);
        }}
        aria-label="Dismiss announcement"
        className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-primary-foreground/80 hover:bg-primary-foreground/15 hover:text-primary-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

export default AnnouncementBar;
