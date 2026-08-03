/**
 * Phase 10 | CRM platform SDK.
 *
 * Thin, typed data-access layer over the `crm_*` tables. Every write stamps
 * `owner_id` with the acting user so the owner-or-manager RLS policies match.
 * UI never talks to the tables directly | it calls these helpers.
 */
import { supabase } from "@/integrations/supabase/client";

export type LifecycleStage =
  | "lead"
  | "mql"
  | "sql"
  | "opportunity"
  | "customer"
  | "evangelist"
  | "churned";

export const LIFECYCLE_STAGES: LifecycleStage[] = [
  "lead",
  "mql",
  "sql",
  "opportunity",
  "customer",
  "evangelist",
  "churned",
];

export type ActivityType = "call" | "email" | "meeting" | "demo" | "note" | "task";
export const ACTIVITY_TYPES: ActivityType[] = ["call", "email", "meeting", "demo", "note", "task"];

export interface Company {
  id: string;
  name: string;
  domain: string | null;
  industry: string | null;
  size: string | null;
  country: string | null;
  annual_revenue: number | null;
  website: string | null;
  phone: string | null;
  tags: string[];
  owner_id: string | null;
  created_at: string;
}

export interface Contact {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  company_id: string | null;
  lifecycle_stage: string;
  status: string;
  lead_source: string | null;
  lead_score: number;
  tags: string[];
  marketing_consent: boolean;
  unsubscribed: boolean;
  last_activity_at: string | null;
  owner_id: string | null;
  created_at: string;
}

export interface PipelineStage {
  id: string;
  pipeline_id: string;
  name: string;
  position: number;
  win_probability: number;
  is_won: boolean;
  is_lost: boolean;
}

export interface Deal {
  id: string;
  title: string;
  pipeline_id: string | null;
  stage_id: string | null;
  contact_id: string | null;
  company_id: string | null;
  value_amount: number;
  currency: string;
  probability: number;
  status: string;
  close_reason: string | null;
  expected_close_date: string | null;
  owner_id: string | null;
  created_at: string;
}

export interface Activity {
  id: string;
  activity_type: string;
  subject: string;
  body: string | null;
  contact_id: string | null;
  deal_id: string | null;
  due_at: string | null;
  completed_at: string | null;
  outcome: string | null;
  created_at: string;
}

export interface CrmNote {
  id: string;
  body: string;
  pinned: boolean;
  contact_id: string | null;
  deal_id: string | null;
  created_at: string;
}

export interface CrmTask {
  id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  priority: string;
  status: string;
  assignee_id: string | null;
  contact_id: string | null;
  deal_id: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface CrmAutomation {
  id: string;
  name: string;
  description: string | null;
  trigger_type: string;
  trigger_config: unknown;
  actions: unknown;
  enabled: boolean;
  last_run_at: string | null;
  run_count: number;
}

async function uid(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

/** Lead scoring: deterministic, explainable, and cheap enough to run inline. */
export function scoreLead(c: Partial<Contact>): number {
  let score = 0;
  if (c.email) score += 15;
  if (c.phone) score += 10;
  if (c.company_id) score += 15;
  if (c.job_title) score += 10;
  if (c.marketing_consent) score += 10;
  if (c.lead_source === "referral") score += 20;
  else if (c.lead_source === "organic") score += 10;
  if ((c.tags?.length ?? 0) > 0) score += 5;
  if (c.lifecycle_stage === "customer") score += 15;
  return Math.min(100, score);
}

/* ---------------- companies ---------------- */
export async function listCompanies(limit = 200) {
  const { data, error } = await supabase
    .from("crm_companies")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as Company[];
}

export async function createCompany(input: { name: string; domain?: string; industry?: string; country?: string }) {
  const owner = await uid();
  const { data, error } = await supabase
    .from("crm_companies")
    .insert([{ ...input, owner_id: owner }])
    .select("*")
    .single();
  if (error) throw error;
  return data as unknown as Company;
}

/* ---------------- contacts ---------------- */
export async function listContacts(opts?: { stage?: string; search?: string; limit?: number }) {
  let q = supabase.from("crm_contacts").select("*").order("created_at", { ascending: false });
  if (opts?.stage) q = q.eq("lifecycle_stage", opts.stage);
  if (opts?.search) q = q.or(`email.ilike.%${opts.search}%,last_name.ilike.%${opts.search}%,first_name.ilike.%${opts.search}%`);
  const { data, error } = await q.limit(opts?.limit ?? 200);
  if (error) throw error;
  return (data ?? []) as unknown as Contact[];
}

export async function createContact(input: {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  job_title?: string;
  company_id?: string | null;
  lifecycle_stage?: LifecycleStage;
  lead_source?: string;
  marketing_consent?: boolean;
}) {
  const owner = await uid();
  const payload = { ...input, owner_id: owner, lead_score: scoreLead(input as Partial<Contact>) };
  const { data, error } = await supabase.from("crm_contacts").insert([payload]).select("*").single();
  if (error) throw error;
  return data as unknown as Contact;
}

export async function setLifecycleStage(id: string, stage: LifecycleStage) {
  const { error } = await supabase.from("crm_contacts").update({ lifecycle_stage: stage }).eq("id", id);
  if (error) throw error;
}

export async function deleteContact(id: string) {
  const { error } = await supabase.from("crm_contacts").delete().eq("id", id);
  if (error) throw error;
}

/* ---------------- pipeline + deals ---------------- */
export async function listStages() {
  const { data, error } = await supabase
    .from("crm_pipeline_stages")
    .select("*")
    .order("position", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as PipelineStage[];
}

export async function listDeals(limit = 300) {
  const { data, error } = await supabase
    .from("crm_deals")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as Deal[];
}

export async function createDeal(input: {
  title: string;
  value_amount?: number;
  stage_id?: string | null;
  pipeline_id?: string | null;
  contact_id?: string | null;
  expected_close_date?: string | null;
}) {
  const owner = await uid();
  const { data, error } = await supabase
    .from("crm_deals")
    .insert([{ ...input, owner_id: owner }])
    .select("*")
    .single();
  if (error) throw error;
  return data as unknown as Deal;
}

/** Move a deal between stages; win/lost stages also close the deal. */
export async function moveDeal(dealId: string, stage: PipelineStage) {
  const patch: Record<string, unknown> = {
    stage_id: stage.id,
    probability: stage.win_probability,
  };
  if (stage.is_won) {
    patch.status = "won";
    patch.closed_at = new Date().toISOString();
  } else if (stage.is_lost) {
    patch.status = "lost";
    patch.closed_at = new Date().toISOString();
  } else {
    patch.status = "open";
    patch.closed_at = null;
  }
  const { error } = await supabase.from("crm_deals").update(patch).eq("id", dealId);
  if (error) throw error;
}

/** Weighted pipeline value: sum(value * probability) over open deals. */
export function weightedValue(deals: Deal[]): number {
  return deals
    .filter((d) => d.status === "open")
    .reduce((sum, d) => sum + Number(d.value_amount) * (Number(d.probability) / 100), 0);
}

/* ---------------- activities, notes, tasks ---------------- */
export async function listActivities(limit = 100) {
  const { data, error } = await supabase
    .from("crm_activities")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as Activity[];
}

export async function logActivity(input: {
  activity_type: ActivityType;
  subject: string;
  body?: string;
  contact_id?: string | null;
  deal_id?: string | null;
  due_at?: string | null;
  outcome?: string;
}) {
  const owner = await uid();
  const { error } = await supabase.from("crm_activities").insert([{ ...input, owner_id: owner }]);
  if (error) throw error;
  if (input.contact_id) {
    await supabase
      .from("crm_contacts")
      .update({ last_activity_at: new Date().toISOString() })
      .eq("id", input.contact_id);
  }
}

export async function listNotes(limit = 100) {
  const { data, error } = await supabase
    .from("crm_notes")
    .select("*")
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as CrmNote[];
}

export async function addNote(input: { body: string; contact_id?: string | null; deal_id?: string | null; pinned?: boolean }) {
  const owner = await uid();
  const { error } = await supabase.from("crm_notes").insert([{ ...input, owner_id: owner }]);
  if (error) throw error;
}

export async function listTasks(limit = 100) {
  const { data, error } = await supabase
    .from("crm_tasks")
    .select("*")
    .order("due_at", { ascending: true, nullsFirst: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as CrmTask[];
}

export async function createTask(input: {
  title: string;
  description?: string;
  due_at?: string | null;
  priority?: "low" | "normal" | "high" | "urgent";
  contact_id?: string | null;
  deal_id?: string | null;
}) {
  const owner = await uid();
  const { error } = await supabase
    .from("crm_tasks")
    .insert([{ ...input, owner_id: owner, assignee_id: owner }]);
  if (error) throw error;
}

export async function completeTask(id: string) {
  const { error } = await supabase
    .from("crm_tasks")
    .update({ status: "done", completed_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/* ---------------- automation ---------------- */
export const CRM_TRIGGERS = [
  "contact.created",
  "contact.stage_changed",
  "deal.created",
  "deal.stage_changed",
  "deal.won",
  "deal.lost",
  "task.overdue",
] as const;

export const CRM_ACTIONS = [
  "create_task",
  "log_activity",
  "set_stage",
  "assign_owner",
  "notify",
  "add_tag",
  "enroll_campaign",
] as const;

export async function listAutomations() {
  const { data, error } = await supabase
    .from("crm_automations")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as CrmAutomation[];
}

export async function createAutomation(input: {
  name: string;
  trigger_type: string;
  actions: { type: string; config?: Record<string, unknown> }[];
  description?: string;
}) {
  const owner = await uid();
  const { error } = await supabase.from("crm_automations").insert([
    {
      name: input.name,
      description: input.description ?? null,
      trigger_type: input.trigger_type,
      actions: input.actions as never,
      created_by: owner,
    },
  ]);
  if (error) throw error;
}

export async function toggleAutomation(id: string, enabled: boolean) {
  const { error } = await supabase.from("crm_automations").update({ enabled }).eq("id", id);
  if (error) throw error;
}
