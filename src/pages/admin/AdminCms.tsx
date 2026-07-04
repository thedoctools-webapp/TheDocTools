import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CrudPanel from "@/components/admin/CrudPanel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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
