import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CrudPanel from "@/components/admin/CrudPanel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import CatalogSyncCard from "@/components/admin/CatalogSyncCard";
import ObservabilityDashboard from "@/components/admin/ObservabilityDashboard";
import FilePlatformPanel from "@/components/admin/FilePlatformPanel";

export default function AdminCms() {
  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Content Management</h1>
          <p className="text-sm text-muted-foreground">
            Manage catalog, blog, docs, SEO, billing, and platform settings.
          </p>
        </div>

        <Tabs defaultValue="tools" className="w-full">
          <TabsList className="flex flex-wrap h-auto">
            <TabsTrigger value="tools">Tools</TabsTrigger>
            <TabsTrigger value="categories">Categories</TabsTrigger>
            <TabsTrigger value="blog">Blog</TabsTrigger>
            <TabsTrigger value="docs">Docs</TabsTrigger>
            <TabsTrigger value="seo">SEO &amp; Redirects</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="email">Email</TabsTrigger>
            <TabsTrigger value="billing">Billing</TabsTrigger>
            <TabsTrigger value="ai">AI</TabsTrigger>
            <TabsTrigger value="community">Community</TabsTrigger>
            <TabsTrigger value="api">API</TabsTrigger>
            <TabsTrigger value="enterprise">Enterprise</TabsTrigger>
            <TabsTrigger value="marketplace">Marketplace</TabsTrigger>
            <TabsTrigger value="tenants">Tenants</TabsTrigger>
            <TabsTrigger value="flags">Flags</TabsTrigger>
            <TabsTrigger value="observability">Observability</TabsTrigger>
            <TabsTrigger value="audit">Audit</TabsTrigger>
          </TabsList>

          <TabsContent value="tools">
            <CatalogSyncCard />
            <div className="h-4" />
            <Panel title="Tools">
              <CrudPanel
                table="tools"
                displayColumns={["slug", "name", "status", "is_featured", "updated_at"]}
                orderBy={{ column: "updated_at" }}
                template={{
                  slug: "",
                  name: "",
                  description: "",
                  status: "draft",
                  is_featured: false,
                  is_popular: false,
                  is_new: false,
                }}
              />
            </Panel>
            <Panel title="Tool ratings" className="mt-4">
              <CrudPanel
                table="tool_ratings"
                displayColumns={["tool_id", "rating", "review", "created_at"]}
                creatable={false}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="categories">
            <Panel title="Categories">
              <CrudPanel
                table="categories"
                displayColumns={["slug", "name", "sort_order", "status"]}
                orderBy={{ column: "sort_order", ascending: true }}
                template={{ slug: "", name: "", sort_order: 0, status: "published" }}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="blog">
            <Panel title="Blog posts">
              <CrudPanel
                table="blog_posts"
                displayColumns={["slug", "title", "status", "published_at"]}
                orderBy={{ column: "created_at" }}
                template={{
                  slug: "",
                  title: "",
                  excerpt: "",
                  content: "",
                  status: "draft",
                }}
              />
            </Panel>
            <Panel title="Blog categories" className="mt-4">
              <CrudPanel
                table="blog_categories"
                displayColumns={["slug", "name", "sort_order"]}
                orderBy={{ column: "sort_order", ascending: true }}
                template={{ slug: "", name: "", sort_order: 0 }}
              />
            </Panel>
            <Panel title="Blog tags" className="mt-4">
              <CrudPanel
                table="blog_tags"
                displayColumns={["slug", "name"]}
                orderBy={{ column: "name", ascending: true }}
                template={{ slug: "", name: "" }}
              />
            </Panel>
            <Panel title="Comments (moderation)" className="mt-4">
              <CrudPanel
                table="blog_comments"
                displayColumns={["post_id", "status", "content", "created_at"]}
                creatable={false}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="docs">
            <Panel title="Doc spaces">
              <CrudPanel
                table="doc_spaces"
                displayColumns={["slug", "name", "status"]}
                orderBy={{ column: "name", ascending: true }}
                template={{ slug: "", name: "", status: "published" }}
              />
            </Panel>
            <Panel title="Doc sections" className="mt-4">
              <CrudPanel
                table="doc_sections"
                displayColumns={["slug", "title", "space_id", "sort_order"]}
                orderBy={{ column: "sort_order", ascending: true }}
                template={{ slug: "", title: "", sort_order: 0 }}
              />
            </Panel>
            <Panel title="Doc pages" className="mt-4">
              <CrudPanel
                table="doc_pages"
                displayColumns={["slug", "title", "status", "updated_at"]}
                orderBy={{ column: "updated_at" }}
                template={{
                  slug: "",
                  title: "",
                  body_mdx: "",
                  status: "draft",
                }}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="seo">
            <Panel title="SEO metadata (per route)">
              <CrudPanel
                table="seo_metadata"
                displayColumns={["path", "title", "description", "updated_at"]}
                orderBy={{ column: "path", ascending: true }}
                template={{ path: "/", title: "", description: "" }}
              />
            </Panel>
            <Panel title="Redirects" className="mt-4">
              <CrudPanel
                table="redirects"
                displayColumns={["from_path", "to_path", "status_code", "is_active"]}
                orderBy={{ column: "from_path", ascending: true }}
                template={{ from_path: "", to_path: "", status_code: 301, is_active: true }}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="settings">
            <Panel title="Site settings">
              <CrudPanel
                table="site_settings"
                displayColumns={["key", "value", "updated_at"]}
                orderBy={{ column: "key", ascending: true }}
                template={{ key: "", value: {}, description: "" }}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="email">
            <Panel title="Email templates">
              <CrudPanel
                table="email_templates"
                displayColumns={["slug", "subject", "is_active", "updated_at"]}
                orderBy={{ column: "slug", ascending: true }}
                template={{
                  slug: "",
                  subject: "",
                  html_body: "",
                  text_body: "",
                  is_active: true,
                }}
              />
            </Panel>
            <Panel title="Email logs" className="mt-4">
              <CrudPanel
                table="email_logs"
                displayColumns={["to_email", "subject", "status", "created_at"]}
                creatable={false}
                editable={false}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="billing">
            <Panel title="Plans">
              <CrudPanel
                table="plans"
                displayColumns={["slug", "name", "price_cents", "is_active"]}
                orderBy={{ column: "sort_order", ascending: true }}
                template={{
                  slug: "",
                  name: "",
                  price_cents: 0,
                  currency: "USD",
                  interval: "month",
                  is_active: true,
                }}
              />
            </Panel>
            <Panel title="Features" className="mt-4">
              <CrudPanel
                table="features"
                displayColumns={["slug", "name"]}
                orderBy={{ column: "slug", ascending: true }}
                template={{ slug: "", name: "" }}
              />
            </Panel>
            <Panel title="Coupons" className="mt-4">
              <CrudPanel
                table="coupons"
                displayColumns={["code", "discount_type", "discount_value", "is_active", "expires_at"]}
                orderBy={{ column: "created_at" }}
                template={{
                  code: "",
                  discount_type: "percent",
                  discount_value: 10,
                  is_active: true,
                }}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="ai">
            <Panel title="AI models">
              <CrudPanel
                table="ai_models"
                displayColumns={["slug", "provider", "is_active", "updated_at"]}
                orderBy={{ column: "slug", ascending: true }}
                template={{ slug: "", provider: "lovable", is_active: true }}
              />
            </Panel>
            <Panel title="AI prompts" className="mt-4">
              <CrudPanel
                table="ai_prompts"
                displayColumns={["slug", "version", "is_active", "updated_at"]}
                orderBy={{ column: "updated_at" }}
                template={{ slug: "", version: 1, system: "", user_template: "", is_active: true }}
              />
            </Panel>
            <Panel title="AI runs" className="mt-4">
              <CrudPanel
                table="ai_runs"
                displayColumns={["user_id", "model", "status", "tokens_in", "tokens_out", "created_at"]}
                creatable={false}
                editable={false}
              />
            </Panel>
            <Panel title="AI credits" className="mt-4">
              <CrudPanel
                table="ai_credits"
                displayColumns={["user_id", "balance", "lifetime", "updated_at"]}
                orderBy={{ column: "updated_at" }}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="community">
            <Panel title="Forum categories">
              <CrudPanel
                table="forum_categories"
                displayColumns={["slug", "name", "sort_order"]}
                orderBy={{ column: "sort_order", ascending: true }}
                template={{ slug: "", name: "", sort_order: 0 }}
              />
            </Panel>
            <Panel title="Threads" className="mt-4">
              <CrudPanel
                table="forum_threads"
                displayColumns={["title", "category_id", "status", "created_at"]}
                creatable={false}
              />
            </Panel>
            <Panel title="Bug reports" className="mt-4">
              <CrudPanel
                table="bug_reports"
                displayColumns={["title", "severity", "status", "created_at"]}
                creatable={false}
              />
            </Panel>
            <Panel title="Feature requests" className="mt-4">
              <CrudPanel
                table="feature_requests"
                displayColumns={["title", "status", "votes_count", "created_at"]}
                creatable={false}
              />
            </Panel>
            <Panel title="Roadmap" className="mt-4">
              <CrudPanel
                table="roadmap_items"
                displayColumns={["title", "status", "target_quarter", "sort_order"]}
                orderBy={{ column: "sort_order", ascending: true }}
                template={{ title: "", status: "planned", sort_order: 0 }}
              />
            </Panel>
            <Panel title="Badges" className="mt-4">
              <CrudPanel
                table="badges"
                displayColumns={["slug", "name", "tier"]}
                orderBy={{ column: "slug", ascending: true }}
                template={{ slug: "", name: "", tier: "bronze" }}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="api">
            <Panel title="API keys">
              <CrudPanel
                table="api_keys"
                displayColumns={["prefix", "user_id", "scopes", "last_used", "is_active"]}
                creatable={false}
              />
            </Panel>
            <Panel title="API request logs" className="mt-4">
              <CrudPanel
                table="api_request_logs"
                displayColumns={["api_key_id", "method", "path", "status_code", "created_at"]}
                creatable={false}
                editable={false}
              />
            </Panel>
            <Panel title="Developer applications" className="mt-4">
              <CrudPanel
                table="developer_applications"
                displayColumns={["name", "client_id", "status", "updated_at"]}
                creatable={false}
              />
            </Panel>
            <Panel title="OpenAPI specs" className="mt-4">
              <CrudPanel
                table="openapi_specs"
                displayColumns={["version", "is_current", "updated_at"]}
                orderBy={{ column: "version", ascending: false }}
                template={{ version: "1.0.0", spec: {}, is_current: false }}
              />
            </Panel>
            <Panel title="API scopes" className="mt-4">
              <CrudPanel
                table="api_scopes"
                displayColumns={["slug", "description"]}
                orderBy={{ column: "slug", ascending: true }}
                template={{ slug: "", description: "" }}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="enterprise">
            <Panel title="Workspace subscriptions">
              <CrudPanel
                table="workspace_subscriptions"
                displayColumns={["workspace_id", "plan_id", "seat_count", "seats_used", "status"]}
                creatable={false}
              />
            </Panel>
            <Panel title="SSO configurations" className="mt-4">
              <CrudPanel
                table="sso_configurations"
                displayColumns={["workspace_id", "provider", "domain", "is_active"]}
                creatable={false}
              />
            </Panel>
            <Panel title="Enterprise quotes" className="mt-4">
              <CrudPanel
                table="enterprise_quotes"
                displayColumns={["company_name", "contact_email", "seats", "status", "created_at"]}
                template={{ company_name: "", contact_email: "", status: "new" }}
              />
            </Panel>
            <Panel title="Webhooks" className="mt-4">
              <CrudPanel
                table="webhooks"
                displayColumns={["workspace_id", "url", "is_active", "updated_at"]}
                creatable={false}
              />
            </Panel>
            <Panel title="Webhook deliveries" className="mt-4">
              <CrudPanel
                table="webhook_deliveries"
                displayColumns={["webhook_id", "event", "response_status", "attempts", "created_at"]}
                creatable={false}
                editable={false}
              />
            </Panel>
            <Panel title="Audit log archives" className="mt-4">
              <CrudPanel
                table="audit_log_archives"
                displayColumns={["period_start", "period_end", "record_count", "storage_path"]}
                creatable={false}
                editable={false}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="marketplace">
            <Panel title="Listings">
              <CrudPanel
                table="marketplace_listings"
                displayColumns={["slug", "name", "status", "price_cents", "updated_at"]}
                orderBy={{ column: "updated_at" }}
                template={{ slug: "", name: "", status: "draft", price_cents: 0, currency: "USD" }}
              />
            </Panel>
            <Panel title="Listing versions" className="mt-4">
              <CrudPanel
                table="listing_versions"
                displayColumns={["listing_id", "version", "status", "created_at"]}
                template={{ version: "1.0.0", status: "draft", manifest: {} }}
              />
            </Panel>
            <Panel title="Listing reviews" className="mt-4">
              <CrudPanel
                table="listing_reviews"
                displayColumns={["listing_id", "rating", "review", "created_at"]}
                creatable={false}
              />
            </Panel>
            <Panel title="Developer payouts" className="mt-4">
              <CrudPanel
                table="developer_payouts"
                displayColumns={["developer_id", "amount_cents", "period_end", "status"]}
                creatable={false}
                editable={false}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="tenants">
            <Panel title="Tenants">
              <CrudPanel
                table="tenants"
                displayColumns={["slug", "name", "plan", "status", "updated_at"]}
                orderBy={{ column: "slug", ascending: true }}
                template={{ slug: "", name: "", plan: "standard", status: "active" }}
              />
            </Panel>
            <Panel title="Tenant domains" className="mt-4">
              <CrudPanel
                table="tenant_domains"
                displayColumns={["tenant_id", "domain", "is_primary", "is_verified"]}
                template={{ domain: "", is_primary: false, is_verified: false }}
              />
            </Panel>
            <Panel title="Tenant themes" className="mt-4">
              <CrudPanel
                table="tenant_themes"
                displayColumns={["tenant_id", "primary_color", "accent_color", "font_pair"]}
                template={{ primary_color: "#5B8CFF", accent_color: "#0B1220" }}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="flags">
            <Panel title="Feature flags">
              <CrudPanel
                table="feature_flags"
                displayColumns={["slug", "is_enabled", "rollout_percentage", "updated_at"]}
                orderBy={{ column: "slug", ascending: true }}
                template={{ slug: "", is_enabled: false, rollout_percentage: 0 }}
              />
            </Panel>
            <Panel title="Flag overrides" className="mt-4">
              <CrudPanel
                table="feature_flag_overrides"
                displayColumns={["flag_slug", "user_id", "is_enabled", "created_at"]}
                template={{ flag_slug: "", user_id: "", is_enabled: true }}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="observability">
            <ObservabilityDashboard />
            <div className="h-4" />
            <FilePlatformPanel />
            <div className="h-4" />
            <Panel title="Service logs">
              <CrudPanel
                table="service_logs"
                displayColumns={["service", "level", "message", "created_at"]}
                creatable={false}
                editable={false}
                deletable={false}
              />
            </Panel>
            <Panel title="Error reports" className="mt-4">
              <CrudPanel
                table="error_reports"
                displayColumns={["service", "message", "count", "resolved", "last_seen_at"]}
                creatable={false}
              />
            </Panel>
          </TabsContent>

          <TabsContent value="audit">
            <Panel title="Audit log">
              <CrudPanel
                table="audit_logs"
                displayColumns={["actor_id", "action", "entity_type", "entity_id", "created_at"]}
                creatable={false}
                editable={false}
                deletable={false}
              />
            </Panel>
          </TabsContent>
        </Tabs>

      </div>
    </DashboardLayout>
  );
}

function Panel({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader className="py-3">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
