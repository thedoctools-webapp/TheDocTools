// Volume 5 | CMS Engine | Pages service
// Client-safe wrapper around cms_pages + cms_page_blocks + cms_revisions.
// Authorization is enforced by requireCan() and RLS; publish goes through
// the workflow engine so audit + notifications stay consistent.

import { supabase } from "@/integrations/supabase/client";
import { requireCan } from "@/lib/authz/can";

export type PageStatus = "draft" | "in_review" | "published" | "archived";

export interface CmsPage {
  id: string;
  slug: string;
  locale: string;
  route: string;
  title: string;
  subtitle: string | null;
  status: PageStatus;
  seo: Record<string, unknown> | null;
  latest_published_revision_no: number | null;
  published_at: string | null;
  version: number;
}

export interface CmsBlock {
  id: string;
  page_id: string;
  block_kind: string;
  sort_order: number;
  content: Record<string, unknown>;
  version: number;
}

export const pages = {
  async list(opts: { locale?: string; status?: PageStatus; route?: string } = {}) {
    let q = supabase.from("cms_pages").select("*").is("deleted_at", null);
    if (opts.locale) q = q.eq("locale", opts.locale);
    if (opts.status) q = q.eq("status", opts.status);
    if (opts.route) q = q.eq("route", opts.route);
    const { data, error } = await q.order("updated_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as CmsPage[];
  },

  async get(slug: string, locale = "en") {
    const { data, error } = await supabase
      .from("cms_pages")
      .select("*")
      .eq("slug", slug)
      .eq("locale", locale)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw error;
    return (data ?? null) as unknown as CmsPage | null;
  },

  async create(input: { slug: string; locale?: string; route: string; title: string }) {
    await requireCan("create", { type: "page" });
    const { data, error } = await supabase
      .from("cms_pages")
      .insert({
        slug: input.slug,
        locale: input.locale ?? "en",
        route: input.route,
        title: input.title,
        status: "draft" as PageStatus,
      })
      .select("*")
      .single();
    if (error) throw error;
    return data as unknown as CmsPage;
  },

  async update(id: string, patch: Partial<Pick<CmsPage, "title" | "subtitle" | "seo" | "route">>) {
    await requireCan("edit", { type: "page", id });
    const { data, error } = await supabase
      .from("cms_pages")
      .update(patch as never)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return data as unknown as CmsPage;
  },

  async publish(id: string, reason?: string) {
    await requireCan("publish", { type: "page", id });
    // Snapshot current page + blocks into cms_revisions.
    const { data: page, error: pErr } = await supabase
      .from("cms_pages").select("*").eq("id", id).single();
    if (pErr) throw pErr;
    const { data: blocks, error: bErr } = await supabase
      .from("cms_page_blocks").select("*").eq("page_id", id).order("sort_order");
    if (bErr) throw bErr;

    const nextRev = (page.latest_published_revision_no ?? 0) + 1;
    const { error: rErr } = await supabase.from("cms_revisions").insert({
      aggregate_type: "cms_page",
      aggregate_id: id,
      revision_no: nextRev,
      snapshot: { page, blocks } as never,
      is_published: true,
    });
    if (rErr) throw rErr;

    const { data: updated, error: uErr } = await supabase
      .from("cms_pages")
      .update({
        status: "published" as PageStatus,
        latest_published_revision_no: nextRev,
        published_at: new Date().toISOString(),
      } as never)
      .eq("id", id)
      .select("*")
      .single();
    if (uErr) throw uErr;

    await supabase.rpc("emit_service_event", {
      _event_name: "cms.page.published",
      _aggregate_type: "cms_page",
      _aggregate_id: id,
      _payload: { revision_no: nextRev, reason: reason ?? null } as never,
    });

    return updated as unknown as CmsPage;
  },

  async archive(id: string) {
    await requireCan("archive", { type: "page", id });
    const { error } = await supabase
      .from("cms_pages")
      .update({ status: "archived" as PageStatus } as never)
      .eq("id", id);
    if (error) throw error;
  },
};

export const blocks = {
  async list(pageId: string) {
    const { data, error } = await supabase
      .from("cms_page_blocks")
      .select("*")
      .eq("page_id", pageId)
      .order("sort_order");
    if (error) throw error;
    return (data ?? []) as unknown as CmsBlock[];
  },

  async upsertMany(
    pageId: string,
    items: Array<Pick<CmsBlock, "block_kind" | "sort_order" | "content"> & { id?: string }>,
  ) {
    await requireCan("edit", { type: "page", id: pageId });
    const rows = items.map((b) => ({ ...b, page_id: pageId }));
    const { data, error } = await supabase
      .from("cms_page_blocks")
      .upsert(rows as never)
      .select("*");
    if (error) throw error;
    return (data ?? []) as unknown as CmsBlock[];
  },

  async remove(id: string, pageId: string) {
    await requireCan("edit", { type: "page", id: pageId });
    const { error } = await supabase.from("cms_page_blocks").delete().eq("id", id);
    if (error) throw error;
  },
};
