// Wave 7: Public discovery page combining featured + all public tools with search.
import { useState } from "react";
import { Input } from "@/components/ui/input";
import ToolDiscoveryGrid from "@/components/ToolDiscoveryGrid";
import SEOHead from "@/components/SEOHead";

export default function DiscoverTools() {
  const [q, setQ] = useState("");
  return (
    <main className="container mx-auto px-4 py-10 space-y-10">
      <SEOHead
        title="Discover Tools | DocTools"
        description="Browse featured and community-rated document, PDF, and image tools on DocTools."
      />
      <header className="space-y-3 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight">Discover Tools</h1>
        <p className="text-muted-foreground">
          Explore featured tools and highly-rated utilities from the DocTools catalog.
        </p>
        <Input
          type="search"
          placeholder="Search tools..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search public tools"
        />
      </header>

      {!q && (
        <ToolDiscoveryGrid
          heading="Featured"
          featuredOnly
          limit={9}
          emptyLabel="No featured tools yet."
        />
      )}

      <ToolDiscoveryGrid
        heading={q ? "Search results" : "All tools"}
        q={q || undefined}
        limit={60}
        emptyLabel={q ? "No tools match your search." : "No public tools yet."}
      />
    </main>
  );
}
