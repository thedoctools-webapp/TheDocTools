// Lightweight role landing pages that point at the existing operator consoles.
// They keep every sidebar entry on a real page with real next steps.
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PageHeading, Panel } from "./dashUi";

const Simple = ({
  title,
  description,
  links,
  note,
}: {
  title: string;
  description: string;
  links: { label: string; to: string }[];
  note?: string;
}) => (
  <>
    <PageHeading title={title} description={description} />
    <Panel title="Jump to">
      <div className="flex flex-wrap gap-2">
        {links.map((l) => (
          <Button key={l.to} asChild variant="outline" size="sm">
            <Link to={l.to}>{l.label}</Link>
          </Button>
        ))}
      </div>
      {note && <p className="mt-4 text-sm text-muted-foreground">{note}</p>}
    </Panel>
  </>
);

export const BlogPage = () => (
  <Simple
    title="Blog"
    description="Write, schedule and publish posts."
    links={[
      { label: "Editorial calendar", to: "/admin/blog" },
      { label: "Approval queue", to: "/dashboard/content/queue" },
      { label: "Public blog", to: "/blog" },
    ]}
  />
);

export const MediaPage = () => (
  <Simple
    title="Media library"
    description="Icons and article images only | never anyone's documents."
    links={[
      { label: "CMS media", to: "/admin/cms" },
      { label: "Tool catalogue", to: "/admin/tools" },
    ]}
    note="Tool screenshots are uploaded from the tool catalogue form."
  />
);

export const TeamPage = () => (
  <Simple
    title="Team seats"
    description="Invite colleagues and manage seat use."
    links={[
      { label: "Team settings", to: "/settings/team" },
      { label: "Plans", to: "/dashboard/plans" },
    ]}
  />
);

export const SupportPage = () => (
  <Simple
    title="Support queue"
    description="Tickets, assignments and response targets."
    links={[
      { label: "Ticket console", to: "/admin/moderation" },
      { label: "Users", to: "/dashboard/admin/users" },
    ]}
  />
);

export const GrowthPage = () => (
  <Simple
    title="Growth"
    description="Funnels, campaigns and experiments."
    links={[
      { label: "Growth console", to: "/admin/growth" },
      { label: "Analytics", to: "/dashboard/admin/analytics" },
      { label: "Experiments", to: "/admin/experiments" },
    ]}
  />
);

export const DeveloperPage = () => (
  <Simple
    title="Developer portal"
    description="API keys, usage and your listings."
    links={[
      { label: "API keys", to: "/developers" },
      { label: "OAuth apps", to: "/developer/oauth-apps" },
      { label: "Marketplace", to: "/marketplace" },
    ]}
  />
);

export const ToolCatalogueLink = () => (
  <Simple
    title="Tool catalogue"
    description="The single source of truth for the public tool count."
    links={[
      { label: "Open catalogue editor", to: "/admin/tools" },
      { label: "Public catalogue", to: "/tools" },
    ]}
  />
);

export default Simple;
