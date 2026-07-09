// Wave K - Logo wall for "trusted by" strips. Accepts either image URLs or
// text/wordmarks. Filters to muted foreground by default so the strip
// stays quiet against dense landing content.
import * as React from "react";
import { cn } from "@/lib/utils";

export interface LogoItem {
  name: string;
  /** Image URL. When absent, `name` renders as a wordmark. */
  src?: string;
  href?: string;
}

interface LogoWallProps {
  items: LogoItem[];
  className?: string;
  /** When true, drops the grayscale filter and full opacity is used. */
  vivid?: boolean;
}

export function LogoWall({ items, className, vivid = false }: LogoWallProps) {
  return (
    <ul
      className={cn(
        "grid grid-cols-2 items-center gap-x-6 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6",
        className,
      )}
    >
      {items.map((logo) => {
        const inner = logo.src ? (
          <img
            src={logo.src}
            alt={logo.name}
            className={cn(
              "mx-auto h-8 w-auto object-contain",
              !vivid && "opacity-70 grayscale transition hover:opacity-100 hover:grayscale-0",
            )}
            loading="lazy"
          />
        ) : (
          <span
            className={cn(
              "block text-center font-display text-lg font-semibold tracking-tight",
              vivid ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {logo.name}
          </span>
        );

        return (
          <li key={logo.name} className="flex items-center justify-center">
            {logo.href ? (
              <a
                href={logo.href}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={logo.name}
              >
                {inner}
              </a>
            ) : (
              inner
            )}
          </li>
        );
      })}
    </ul>
  );
}
