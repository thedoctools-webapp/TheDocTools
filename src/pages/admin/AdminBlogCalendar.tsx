// P22 admin editorial calendar: monthly grid of scheduled + published blog posts.
import { useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useEditorialCalendar, type CalendarPost } from "@/hooks/useEditorialCalendar";

function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth() + 1, 1); }
function addMonths(d: Date, n: number) { return new Date(d.getFullYear(), d.getMonth() + n, 1); }

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function statusVariant(status: string): "default" | "secondary" | "outline" {
  if (status === "published") return "default";
  if (status === "scheduled") return "secondary";
  return "outline";
}

export default function AdminBlogCalendar() {
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const monthStart = startOfMonth(cursor);
  const monthEnd = endOfMonth(cursor);
  const { data, isLoading } = useEditorialCalendar(monthStart, monthEnd);

  const cells = useMemo(() => {
    const firstDow = monthStart.getDay();
    const days = (monthEnd.getTime() - monthStart.getTime()) / (1000 * 60 * 60 * 24);
    const total = Math.ceil((firstDow + days) / 7) * 7;
    const byDay = new Map<number, CalendarPost[]>();
    (data ?? []).forEach((p) => {
      const iso = p.scheduled_at ?? p.published_at;
      if (!iso) return;
      const d = new Date(iso);
      if (d.getMonth() !== monthStart.getMonth()) return;
      const key = d.getDate();
      const arr = byDay.get(key) ?? [];
      arr.push(p);
      byDay.set(key, arr);
    });
    return Array.from({ length: total }, (_, i) => {
      const day = i - firstDow + 1;
      const inMonth = day >= 1 && day <= days;
      return {
        day,
        inMonth,
        posts: inMonth ? byDay.get(day) ?? [] : [],
      };
    });
  }, [data, monthStart, monthEnd]);

  const monthLabel = cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Editorial calendar | DocTools Admin</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <Header />
      <main className="flex-1">
        <section className="border-b bg-muted/30">
          <div className="container max-w-6xl py-10">
            <div className="flex items-center gap-3">
              <CalendarDays className="h-6 w-6 text-primary" />
              <h1 className="font-display text-3xl font-bold">Editorial calendar</h1>
            </div>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              See every scheduled and published blog post on a monthly grid. Use it to spot gaps and pace publishing cadence.
            </p>
          </div>
        </section>

        <section className="container max-w-6xl py-8">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button size="icon" variant="outline" onClick={() => setCursor(addMonths(cursor, -1))} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <h2 className="min-w-[10rem] text-center font-display text-lg font-semibold">{monthLabel}</h2>
              <Button size="icon" variant="outline" onClick={() => setCursor(addMonths(cursor, 1))} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <Button variant="ghost" onClick={() => setCursor(startOfMonth(new Date()))}>Today</Button>
          </div>

          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border bg-border text-xs">
            {WEEKDAYS.map((d) => (
              <div key={d} className="bg-muted px-2 py-2 text-center font-medium text-muted-foreground">{d}</div>
            ))}
            {isLoading
              ? Array.from({ length: 42 }).map((_, i) => (
                  <div key={i} className="min-h-[110px] bg-background p-2"><Skeleton className="h-full w-full" /></div>
                ))
              : cells.map((c, idx) => (
                  <div
                    key={idx}
                    className={`min-h-[110px] space-y-1 p-2 ${c.inMonth ? "bg-background" : "bg-muted/40 text-muted-foreground"}`}
                  >
                    <div className="text-[11px] font-medium">{c.inMonth ? c.day : ""}</div>
                    {c.posts.map((p) => (
                      <a
                        key={p.id}
                        href={`/blog/${p.slug}`}
                        className="block rounded-md border bg-card p-1.5 text-[11px] leading-tight hover:border-primary"
                        title={p.title}
                      >
                        <div className="line-clamp-2 font-medium text-foreground">{p.title}</div>
                        <div className="mt-1">
                          <Badge variant={statusVariant(p.status)} className="h-4 px-1 text-[10px]">
                            {p.status}
                          </Badge>
                        </div>
                      </a>
                    ))}
                  </div>
                ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
