import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const CtaBanner = () => (
  <section className="py-20">
    <div className="container max-w-5xl">
      <div className="relative overflow-hidden rounded-3xl border bg-gradient-to-br from-primary/10 via-card to-card p-10 text-center sm:p-14">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative">
          <div className="mx-auto mb-4 inline-flex items-center gap-1.5 rounded-full border bg-card/80 px-3 py-1 text-xs font-medium text-foreground backdrop-blur">
            <Sparkles className="h-3 w-3 text-primary" />
            Free for everyone
          </div>
          <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
            Start with any tool. No signup needed.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Create a free account to save favorites, sync history and unlock advanced features.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg" className="gap-2">
              <Link to="/register">
                Create free account <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="#tools">Browse all tools</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default CtaBanner;
