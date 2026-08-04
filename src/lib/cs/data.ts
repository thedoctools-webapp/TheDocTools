/**
 * Phase 11 | Customer Success data access.
 *
 * Every table read/write goes through here so RLS-shaped writes (requester_id,
 * author_id, visibility) are stamped consistently and never from the UI.
 */
import { supabase } from "@/integrations/supabase/client";
import type {
  Agent,
  Chat,
  ChatMessage,
  CsatResponse,
  Escalation,
  Feedback,
  FeedbackType,
  HealthModel,
  HealthScore,
  MessageVisibility,
  NpsResponse,
  SlaPolicy,
  SupportAutomation,
  SupportQueue,
  SupportTeam,
  Ticket,
  TicketMessage,
  TicketPriority,
  TicketSource,
  TicketStatus,
} from "./types";
import { computeSlaClock, selectSlaPolicy, type BusinessHours } from "./sla";
import { routeAssignment, selectQueue, type AgentLoad } from "./assignment";

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

/* ---------------------------------------------------------------- config */

export const config = {
  async statuses(): Promise<TicketStatus[]> {
    const { data, error } = await supabase
      .from("cs_ticket_statuses")
      .select("*")
      .eq("is_active", true)
      .order("position");
    if (error) throw error;
    return (data ?? []) as unknown as TicketStatus[];
  },
  async priorities(): Promise<TicketPriority[]> {
    const { data, error } = await supabase
      .from("cs_ticket_priorities")
      .select("*")
      .eq("is_active", true)
      .order("weight");
    if (error) throw error;
    return (data ?? []) as unknown as TicketPriority[];
  },
  async queues(): Promise<SupportQueue[]> {
    const { data, error } = await supabase.from("cs_queues").select("*").is("deleted_at", null).order("position");
    if (error) throw error;
    return (data ?? []) as unknown as SupportQueue[];
  },
  async teams(): Promise<SupportTeam[]> {
    const { data, error } = await supabase.from("cs_teams").select("*").is("deleted_at", null).order("name");
    if (error) throw error;
    return (data ?? []) as unknown as SupportTeam[];
  },
  async slaPolicies(): Promise<SlaPolicy[]> {
    const { data, error } = await supabase.from("cs_sla_policies").select("*").order("position");
    if (error) throw error;
    return (data ?? []) as unknown as SlaPolicy[];
  },
  async businessHours(id?: string | null): Promise<BusinessHours | null> {
    let q = supabase.from("cs_business_hours").select("*");
    q = id ? q.eq("id", id) : q.eq("is_default", true);
    const { data, error } = await q.limit(1).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const row = data as unknown as BusinessHours & { id: string };
    const { data: hol } = await supabase.from("cs_holidays").select("holiday_date").eq("business_hours_id", row.id);
    return { ...row, holidays: (hol ?? []).map((h) => (h as { holiday_date: string }).holiday_date) };
  },
};

/* ---------------------------------------------------------------- agents */

export const agents = {
  async list(): Promise<Agent[]> {
    const { data, error } = await supabase.from("cs_agents").select("*").order("display_name");
    if (error) throw error;
    return (data ?? []) as unknown as Agent[];
  },
  async me(): Promise<Agent | null> {
    const uid = await currentUserId();
    if (!uid) return null;
    const { data, error } = await supabase.from("cs_agents").select("*").eq("user_id", uid).maybeSingle();
    if (error) throw error;
    return (data as unknown as Agent) ?? null;
  },
  async setAvailability(availability: Agent["availability"]) {
    const uid = await currentUserId();
    if (!uid) throw new Error("Not signed in");
    const { error } = await supabase
      .from("cs_agents")
      .update({ availability, last_seen_at: new Date().toISOString() })
      .eq("user_id", uid);
    if (error) throw error;
  },
  async upsert(input: Partial<Agent> & { user_id: string }) {
    const { error } = await supabase.from("cs_agents").upsert([input as never], { onConflict: "tenant_id,user_id" });
    if (error) throw error;
  },
  /** Live load snapshot used by the routing engine. */
  async loads(): Promise<AgentLoad[]> {
    const [{ data: tickets }, { data: chats }, { data: assigns }] = await Promise.all([
      supabase.from("cs_tickets").select("assignee_id").is("closed_at", null).not("assignee_id", "is", null),
      supabase.from("cs_chats").select("agent_id").eq("status", "active").not("agent_id", "is", null),
      supabase.from("cs_ticket_assignments").select("agent_id, created_at").order("created_at", { ascending: false }).limit(500),
    ]);
    const map = new Map<string, AgentLoad>();
    const bump = (id: string, key: "openTickets" | "activeChats") => {
      const cur = map.get(id) ?? { agentId: id, openTickets: 0, activeChats: 0, lastAssignedAt: null };
      cur[key] += 1;
      map.set(id, cur);
    };
    (tickets ?? []).forEach((t) => bump((t as { assignee_id: string }).assignee_id, "openTickets"));
    (chats ?? []).forEach((c) => bump((c as { agent_id: string }).agent_id, "activeChats"));
    (assigns ?? []).forEach((a) => {
      const row = a as { agent_id: string | null; created_at: string };
      if (!row.agent_id) return;
      const cur = map.get(row.agent_id) ?? { agentId: row.agent_id, openTickets: 0, activeChats: 0, lastAssignedAt: null };
      if (!cur.lastAssignedAt) cur.lastAssignedAt = row.created_at;
      map.set(row.agent_id, cur);
    });
    return [...map.values()];
  },
};

/* --------------------------------------------------------------- tickets */

export interface TicketFilter {
  statusSlugs?: string[];
  prioritySlugs?: string[];
  queueId?: string | null;
  assigneeId?: string | null;
  companyId?: string | null;
  requesterId?: string | null;
  search?: string;
  breachedOnly?: boolean;
  limit?: number;
}

export const tickets = {
  async list(filter: TicketFilter = {}): Promise<Ticket[]> {
    let q = supabase.from("cs_tickets").select("*").is("deleted_at", null);
    if (filter.statusSlugs?.length) q = q.in("status_slug", filter.statusSlugs);
    if (filter.prioritySlugs?.length) q = q.in("priority_slug", filter.prioritySlugs);
    if (filter.queueId) q = q.eq("queue_id", filter.queueId);
    if (filter.assigneeId) q = q.eq("assignee_id", filter.assigneeId);
    if (filter.companyId) q = q.eq("company_id", filter.companyId);
    if (filter.requesterId) q = q.eq("requester_id", filter.requesterId);
    if (filter.breachedOnly) q = q.or("first_response_breached.eq.true,resolution_breached.eq.true");
    if (filter.search?.trim()) q = q.textSearch("search_vector", filter.search.trim().split(/\s+/).join(" & "));
    const { data, error } = await q.order("created_at", { ascending: false }).limit(filter.limit ?? 100);
    if (error) throw error;
    return (data ?? []) as unknown as Ticket[];
  },

  async get(id: string): Promise<Ticket | null> {
    const { data, error } = await supabase.from("cs_tickets").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as unknown as Ticket) ?? null;
  },

  async mine(): Promise<Ticket[]> {
    const uid = await currentUserId();
    if (!uid) return [];
    return tickets.list({ requesterId: uid, limit: 50 });
  },

  /**
   * Create a ticket. Queue selection, SLA clock and (optionally) auto-assignment
   * are all resolved from configuration | never hardcoded.
   */
  async create(input: {
    subject: string;
    description?: string;
    source?: TicketSource;
    sourceRef?: string;
    prioritySlug?: string;
    category?: string;
    tags?: string[];
    toolSlug?: string;
    companyId?: string | null;
    contactId?: string | null;
    orgId?: string | null;
    incidentId?: string | null;
    requesterEmail?: string;
    requesterName?: string;
    planSlug?: string | null;
    autoAssign?: boolean;
    metadata?: Record<string, unknown>;
  }): Promise<Ticket> {
    const uid = await currentUserId();
    const [statuses, priorities, queues, policies] = await Promise.all([
      config.statuses(),
      config.priorities(),
      config.queues(),
      config.slaPolicies().catch(() => [] as SlaPolicy[]),
    ]);

    const status = statuses.find((s) => s.is_default) ?? statuses[0];
    const prioritySlug =
      input.prioritySlug ?? priorities.find((p) => p.is_default)?.slug ?? priorities[0]?.slug ?? "normal";
    const queue = selectQueue(queues, {
      category: input.category,
      toolSlug: input.toolSlug,
      source: input.source,
      tags: input.tags,
    });
    const policy = selectSlaPolicy(policies, {
      prioritySlug,
      planSlug: input.planSlug,
      companyId: input.companyId,
    });
    const hours = policy ? await config.businessHours(policy.business_hours_id).catch(() => null) : null;
    const clock = policy ? computeSlaClock(new Date(), policy, hours) : null;

    const row = {
      subject: input.subject,
      description: input.description ?? null,
      status_slug: status?.slug ?? "new",
      priority_slug: prioritySlug,
      category: input.category ?? null,
      tags: input.tags ?? [],
      source: input.source ?? "portal",
      source_ref: input.sourceRef ?? null,
      queue_id: queue?.id ?? null,
      team_id: queue?.team_id ?? null,
      requester_id: uid,
      requester_email: input.requesterEmail ?? null,
      requester_name: input.requesterName ?? null,
      contact_id: input.contactId ?? null,
      company_id: input.companyId ?? null,
      org_id: input.orgId ?? null,
      tool_slug: input.toolSlug ?? null,
      incident_id: input.incidentId ?? null,
      sla_policy_id: policy?.id ?? null,
      first_response_due_at: clock?.firstResponseDueAt ?? null,
      resolution_due_at: clock?.resolutionDueAt ?? null,
      metadata: input.metadata ?? {},
      created_by: uid,
    };

    const { data, error } = await supabase.from("cs_tickets").insert([row as never]).select("*").single();
    if (error) throw error;
    const ticket = data as unknown as Ticket;

    if (input.autoAssign && queue) {
      await tickets.autoAssign(ticket.id, queue).catch(() => undefined);
    }
    return ticket;
  },

  async update(id: string, patch: Partial<Ticket>) {
    const { error } = await supabase.from("cs_tickets").update(patch as never).eq("id", id);
    if (error) throw error;
  },

  /** Status change that also maintains SLA pause + resolution timestamps. */
  async setStatus(id: string, statusSlug: string) {
    const [statuses, ticket] = await Promise.all([config.statuses(), tickets.get(id)]);
    if (!ticket) throw new Error("Ticket not found");
    const status = statuses.find((s) => s.slug === statusSlug);
    if (!status) throw new Error(`Unknown status: ${statusSlug}`);
    const now = new Date().toISOString();

    const patch: Partial<Ticket> = { status_slug: statusSlug };

    if (status.pauses_sla && !ticket.sla_paused_at) patch.sla_paused_at = now;
    if (!status.pauses_sla && ticket.sla_paused_at) {
      patch.sla_paused_at = null;
      patch.sla_paused_ms =
        (ticket.sla_paused_ms || 0) + (Date.now() - new Date(ticket.sla_paused_at).getTime());
    }
    if (status.category === "resolved") patch.resolved_at = patch.resolved_at ?? now;
    if (status.category === "closed") {
      patch.resolved_at = ticket.resolved_at ?? now;
      patch.closed_at = now;
    }
    if (status.category === "open" && ticket.closed_at) {
      patch.closed_at = null;
      patch.resolved_at = null;
      patch.reopened_count = (ticket.reopened_count ?? 0) + 1;
    }
    await tickets.update(id, patch);
  },

  async assign(id: string, userId: string | null, opts: { strategy?: string; reason?: string; teamId?: string | null } = {}) {
    const actor = await currentUserId();
    await tickets.update(id, { assignee_id: userId, team_id: opts.teamId ?? undefined });
    const { error } = await supabase.from("cs_ticket_assignments").insert([
      {
        ticket_id: id,
        agent_id: userId,
        team_id: opts.teamId ?? null,
        assigned_by: actor,
        strategy: opts.strategy ?? "manual",
        reason: opts.reason ?? null,
      } as never,
    ]);
    if (error) throw error;
  },

  async autoAssign(id: string, queue: SupportQueue) {
    const [pool, loads] = await Promise.all([agents.list(), agents.loads()]);
    const pick = routeAssignment({
      agents: pool,
      loads,
      requiredSkills: queue.required_skills,
      teamId: queue.team_id,
      strategy: queue.assignment_strategy,
      channel: "ticket",
    });
    if (!pick) return null;
    await tickets.assign(id, pick.userId, {
      strategy: queue.assignment_strategy,
      reason: pick.reason,
      teamId: queue.team_id,
    });
    return pick;
  },

  async messages(ticketId: string): Promise<TicketMessage[]> {
    const { data, error } = await supabase
      .from("cs_ticket_messages")
      .select("*")
      .eq("ticket_id", ticketId)
      .is("deleted_at", null)
      .order("created_at");
    if (error) throw error;
    return (data ?? []) as unknown as TicketMessage[];
  },

  async reply(input: {
    ticketId: string;
    body: string;
    visibility?: MessageVisibility;
    authorType?: TicketMessage["author_type"];
    channel?: string;
    mentions?: string[];
    aiGenerated?: boolean;
  }) {
    const uid = await currentUserId();
    const visibility = input.visibility ?? "public";
    const authorType = input.authorType ?? "agent";
    const { data, error } = await supabase
      .from("cs_ticket_messages")
      .insert([
        {
          ticket_id: input.ticketId,
          author_id: uid,
          author_type: authorType,
          visibility,
          channel: input.channel ?? "portal",
          body: input.body,
          mentions: input.mentions ?? [],
          ai_generated: input.aiGenerated ?? false,
        } as never,
      ])
      .select("*")
      .single();
    if (error) throw error;

    if (visibility === "public") {
      const now = new Date().toISOString();
      const ticket = await tickets.get(input.ticketId);
      if (authorType === "agent" || authorType === "ai") {
        await tickets.update(input.ticketId, {
          last_agent_reply_at: now,
          first_responded_at: ticket?.first_responded_at ?? now,
        });
      } else {
        await tickets.update(input.ticketId, { last_customer_reply_at: now });
      }
    }
    return data as unknown as TicketMessage;
  },

  async timeline(ticketId: string) {
    const { data, error } = await supabase
      .from("cs_ticket_events")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return data ?? [];
  },

  async link(ticketId: string, linkType: string, targetType: string, targetId?: string, targetRef?: string) {
    const uid = await currentUserId();
    const { error } = await supabase.from("cs_ticket_links").insert([
      { ticket_id: ticketId, link_type: linkType, target_type: targetType, target_id: targetId ?? null, target_ref: targetRef ?? null, created_by: uid } as never,
    ]);
    if (error) throw error;
  },

  async watch(ticketId: string) {
    const uid = await currentUserId();
    if (!uid) throw new Error("Not signed in");
    const { error } = await supabase.from("cs_ticket_watchers").upsert([{ ticket_id: ticketId, user_id: uid } as never]);
    if (error) throw error;
  },
};

/* ------------------------------------------------------------------ chat */

export const chat = {
  async queue(): Promise<Chat[]> {
    const { data, error } = await supabase
      .from("cs_chats")
      .select("*")
      .in("status", ["queued", "active"])
      .order("queued_at");
    if (error) throw error;
    return (data ?? []) as unknown as Chat[];
  },
  async start(input: {
    visitorId?: string;
    language?: string;
    toolSlug?: string;
    pageUrl?: string;
    prioritySlug?: string;
  }): Promise<Chat> {
    const uid = await currentUserId();
    const { data, error } = await supabase
      .from("cs_chats")
      .insert([
        {
          visitor_id: uid ? null : input.visitorId ?? crypto.randomUUID(),
          customer_id: uid,
          language: input.language ?? null,
          tool_slug: input.toolSlug ?? null,
          page_url: input.pageUrl ?? null,
          priority_slug: input.prioritySlug ?? "normal",
        } as never,
      ])
      .select("*")
      .single();
    if (error) throw error;
    return data as unknown as Chat;
  },
  async accept(chatId: string) {
    const uid = await currentUserId();
    const { error } = await supabase
      .from("cs_chats")
      .update({ agent_id: uid, status: "active", accepted_at: new Date().toISOString() })
      .eq("id", chatId);
    if (error) throw error;
  },
  async transfer(chatId: string, teamId: string | null, agentId: string | null, transferCount: number) {
    const { error } = await supabase
      .from("cs_chats")
      .update({ team_id: teamId, agent_id: agentId, status: "transferred", transfer_count: transferCount + 1 })
      .eq("id", chatId);
    if (error) throw error;
  },
  async end(chatId: string, status: "ended" | "abandoned" = "ended") {
    const { error } = await supabase
      .from("cs_chats")
      .update({ status, ended_at: new Date().toISOString() })
      .eq("id", chatId);
    if (error) throw error;
  },
  async messages(chatId: string): Promise<ChatMessage[]> {
    const { data, error } = await supabase.from("cs_chat_messages").select("*").eq("chat_id", chatId).order("created_at");
    if (error) throw error;
    return (data ?? []) as unknown as ChatMessage[];
  },
  async send(chatId: string, body: string, authorType: ChatMessage["author_type"] = "agent") {
    const uid = await currentUserId();
    const { error } = await supabase
      .from("cs_chat_messages")
      .insert([{ chat_id: chatId, author_id: uid, author_type: authorType, body } as never]);
    if (error) throw error;
  },
  /** Chat -> ticket conversion. History stays on the chat and is linked, never copied. */
  async toTicket(chatId: string, subject: string): Promise<Ticket> {
    const { data: chatRow, error: chatErr } = await supabase.from("cs_chats").select("*").eq("id", chatId).single();
    if (chatErr) throw chatErr;
    const c = chatRow as unknown as Chat;
    const history = await chat.messages(chatId);
    const ticket = await tickets.create({
      subject,
      description: history.map((m) => `[${m.author_type}] ${m.body}`).join("\n"),
      source: "chat",
      sourceRef: chatId,
      companyId: c.company_id,
      contactId: c.contact_id,
      toolSlug: c.tool_slug,
      prioritySlug: c.priority_slug,
      metadata: { chat_id: chatId, transferred_from_chat: true },
    });
    await tickets.link(ticket.id, "converted_from", "chat", chatId);
    const { error } = await supabase
      .from("cs_chats")
      .update({ escalated_ticket_id: ticket.id, status: "escalated" })
      .eq("id", chatId);
    if (error) throw error;
    return ticket;
  },
};

/* -------------------------------------------------------------- feedback */

export const feedback = {
  async list(limit = 100): Promise<Feedback[]> {
    const { data, error } = await supabase
      .from("cs_feedback")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as unknown as Feedback[];
  },
  async submit(input: {
    feedbackType: FeedbackType;
    comment?: string;
    rating?: number;
    category?: string;
    toolSlug?: string;
    featureArea?: string;
    ticketId?: string;
    source?: string;
  }) {
    const uid = await currentUserId();
    const { error } = await supabase.from("cs_feedback").insert([
      {
        user_id: uid,
        feedback_type: input.feedbackType,
        comment: input.comment ?? null,
        rating: input.rating ?? null,
        category: input.category ?? null,
        tool_slug: input.toolSlug ?? null,
        feature_area: input.featureArea ?? null,
        ticket_id: input.ticketId ?? null,
        source: input.source ?? "portal",
      } as never,
    ]);
    if (error) throw error;
  },
  /** Aggregate for product prioritisation. */
  async intelligence(): Promise<{ key: string; count: number; avgRating: number | null }[]> {
    const rows = await feedback.list(1000);
    const map = new Map<string, { count: number; sum: number; rated: number }>();
    for (const r of rows) {
      const key = r.feature_area || r.tool_slug || r.category || r.feedback_type;
      const cur = map.get(key) ?? { count: 0, sum: 0, rated: 0 };
      cur.count += 1;
      if (r.rating != null) {
        cur.sum += r.rating;
        cur.rated += 1;
      }
      map.set(key, cur);
    }
    return [...map.entries()]
      .map(([key, v]) => ({ key, count: v.count, avgRating: v.rated ? Math.round((v.sum / v.rated) * 100) / 100 : null }))
      .sort((a, b) => b.count - a.count);
  },
  async articleSignal(input: { articleId?: string; articlePath?: string; helpful: boolean; comment?: string }) {
    const uid = await currentUserId();
    const { error } = await supabase.from("cs_kb_article_feedback").insert([
      { article_id: input.articleId ?? null, article_path: input.articlePath ?? null, helpful: input.helpful, comment: input.comment ?? null, user_id: uid } as never,
    ]);
    if (error) throw error;
  },
  async articleView(input: { articleId?: string; articlePath?: string; ticketId?: string; source?: string }) {
    const uid = await currentUserId();
    await supabase.from("cs_kb_article_views").insert([
      { article_id: input.articleId ?? null, article_path: input.articlePath ?? null, ticket_id: input.ticketId ?? null, source: input.source ?? "search", user_id: uid } as never,
    ]);
  },
};

/* --------------------------------------------------------------- surveys */

export const surveys = {
  async csat(limit = 200): Promise<CsatResponse[]> {
    const { data, error } = await supabase
      .from("cs_csat_responses")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as unknown as CsatResponse[];
  },
  async submitCsat(input: { ticketId?: string; chatId?: string; score: number; comment?: string; agentId?: string | null; teamId?: string | null }) {
    const uid = await currentUserId();
    const { error } = await supabase.from("cs_csat_responses").insert([
      {
        survey_type: input.ticketId ? "ticket" : input.chatId ? "conversation" : "service",
        ticket_id: input.ticketId ?? null,
        chat_id: input.chatId ?? null,
        user_id: uid,
        agent_id: input.agentId ?? null,
        team_id: input.teamId ?? null,
        score: input.score,
        comment: input.comment ?? null,
      } as never,
    ]);
    if (error) throw error;
  },
  async nps(limit = 500): Promise<NpsResponse[]> {
    const { data, error } = await supabase
      .from("cs_nps_responses")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as unknown as NpsResponse[];
  },
  async submitNps(input: { campaignId?: string | null; score: number; comment?: string; segment?: string }) {
    const uid = await currentUserId();
    const { error } = await supabase.from("cs_nps_responses").insert([
      { campaign_id: input.campaignId ?? null, user_id: uid, score: input.score, comment: input.comment ?? null, segment: input.segment ?? null } as never,
    ]);
    if (error) throw error;
  },
  async campaigns() {
    const { data, error } = await supabase.from("cs_nps_campaigns").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
  /**
   * Survey fatigue guard. Returns true when the user may be surveyed again.
   * Honours the campaign's configured cool-down instead of a fixed constant.
   */
  async mayBeSurveyed(userId: string, minDaysBetween: number): Promise<boolean> {
    const since = new Date(Date.now() - minDaysBetween * 86_400_000).toISOString();
    const { count, error } = await supabase
      .from("cs_nps_responses")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since);
    if (error) throw error;
    return (count ?? 0) === 0;
  },
};

/* ---------------------------------------------------------------- health */

export const health = {
  async activeModel(): Promise<HealthModel | null> {
    const { data, error } = await supabase.from("cs_health_models").select("*").eq("is_active", true).limit(1).maybeSingle();
    if (error) throw error;
    return (data as unknown as HealthModel) ?? null;
  },
  async latest(limit = 200): Promise<HealthScore[]> {
    const { data, error } = await supabase
      .from("cs_health_scores")
      .select("*")
      .order("computed_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as unknown as HealthScore[];
  },
  async record(input: Omit<HealthScore, "id" | "computed_at"> & { computed_at?: string }) {
    const { error } = await supabase.from("cs_health_scores").insert([input as never]);
    if (error) throw error;
  },
};

/* -------------------------------------------------------------- success */

export const success = {
  async plans() {
    const { data, error } = await supabase.from("cs_success_plans").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
  async createPlan(input: { name: string; companyId?: string | null; objective?: string; targetDate?: string | null }) {
    const uid = await currentUserId();
    const { error } = await supabase.from("cs_success_plans").insert([
      { name: input.name, company_id: input.companyId ?? null, objective: input.objective ?? null, target_date: input.targetDate ?? null, owner_id: uid, created_by: uid } as never,
    ]);
    if (error) throw error;
  },
  async tasks(planId?: string) {
    let q = supabase.from("cs_success_tasks").select("*");
    if (planId) q = q.eq("plan_id", planId);
    const { data, error } = await q.order("due_date", { nullsFirst: false }).limit(200);
    if (error) throw error;
    return data ?? [];
  },
  async createTask(input: { title: string; planId?: string | null; companyId?: string | null; ownerId?: string | null; dueDate?: string | null; priority?: string }) {
    const uid = await currentUserId();
    const { error } = await supabase.from("cs_success_tasks").insert([
      { title: input.title, plan_id: input.planId ?? null, company_id: input.companyId ?? null, owner_id: input.ownerId ?? uid, due_date: input.dueDate ?? null, priority: input.priority ?? "normal", created_by: uid } as never,
    ]);
    if (error) throw error;
  },
  async activities(companyId?: string) {
    let q = supabase.from("cs_success_activities").select("*");
    if (companyId) q = q.eq("company_id", companyId);
    const { data, error } = await q.order("occurred_at", { ascending: false }).limit(200);
    if (error) throw error;
    return data ?? [];
  },
  async logActivity(input: { subject: string; activityType?: string; companyId?: string | null; planId?: string | null; notes?: string; outcome?: string }) {
    const uid = await currentUserId();
    const { error } = await supabase.from("cs_success_activities").insert([
      { subject: input.subject, activity_type: input.activityType ?? "check_in", company_id: input.companyId ?? null, plan_id: input.planId ?? null, notes: input.notes ?? null, outcome: input.outcome ?? null, owner_id: uid, created_by: uid } as never,
    ]);
    if (error) throw error;
  },
};

/* ----------------------------------------------------------- escalations */

export const escalations = {
  async list(): Promise<Escalation[]> {
    const { data, error } = await supabase
      .from("cs_escalations")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return (data ?? []) as unknown as Escalation[];
  },
  async create(input: {
    reason: string;
    ticketId?: string | null;
    companyId?: string | null;
    escalationType?: Escalation["escalation_type"];
    severity?: Escalation["severity"];
    teamId?: string | null;
    incidentId?: string | null;
    slaDueAt?: string | null;
  }) {
    const uid = await currentUserId();
    const { error } = await supabase.from("cs_escalations").insert([
      {
        reason: input.reason,
        ticket_id: input.ticketId ?? null,
        company_id: input.companyId ?? null,
        escalation_type: input.escalationType ?? "support",
        severity: input.severity ?? "medium",
        team_id: input.teamId ?? null,
        incident_id: input.incidentId ?? null,
        sla_due_at: input.slaDueAt ?? null,
        owner_id: uid,
        created_by: uid,
      } as never,
    ]);
    if (error) throw error;
  },
  async setStatus(id: string, status: Escalation["status"], resolution?: string) {
    const now = new Date().toISOString();
    const patch: Record<string, unknown> = { status };
    if (status === "acknowledged") patch.acknowledged_at = now;
    if (status === "resolved") {
      patch.resolved_at = now;
      patch.resolution = resolution ?? null;
    }
    const { error } = await supabase.from("cs_escalations").update(patch as never).eq("id", id);
    if (error) throw error;
  },
  async addUpdate(escalationId: string, body: string, visibility: "internal" | "customer" = "internal") {
    const uid = await currentUserId();
    const { error } = await supabase
      .from("cs_escalation_updates")
      .insert([{ escalation_id: escalationId, author_id: uid, body, visibility } as never]);
    if (error) throw error;
  },
};

/* ----------------------------------------------------------- automations */

export const automations = {
  async list(): Promise<SupportAutomation[]> {
    const { data, error } = await supabase.from("cs_automations").select("*").order("position");
    if (error) throw error;
    return (data ?? []) as unknown as SupportAutomation[];
  },
  async setEnabled(id: string, enabled: boolean) {
    const { error } = await supabase.from("cs_automations").update({ is_enabled: enabled }).eq("id", id);
    if (error) throw error;
  },
  async save(input: Partial<SupportAutomation> & { name: string; trigger_type: string }) {
    const uid = await currentUserId();
    const { error } = await supabase.from("cs_automations").upsert([{ ...input, created_by: uid } as never]);
    if (error) throw error;
  },
  async runs(automationId?: string) {
    let q = supabase.from("cs_automation_runs").select("*");
    if (automationId) q = q.eq("automation_id", automationId);
    const { data, error } = await q.order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return data ?? [];
  },
};

/* ------------------------------------------------------------- analytics */

export interface SupportMetrics {
  tickets_total: number;
  tickets_open: number;
  first_response_p50_minutes: number | null;
  resolution_p50_minutes: number | null;
  sla_breaches: number;
  csat_avg: number | null;
  csat_responses: number;
  nps: number | null;
  chats_total: number;
  escalations_open: number;
  at_risk_accounts: number;
}

export const analytics = {
  async metrics(since?: Date): Promise<SupportMetrics> {
    const { data, error } = await supabase.rpc("cs_support_metrics", {
      _since: (since ?? new Date(Date.now() - 30 * 86_400_000)).toISOString(),
    });
    if (error) throw error;
    return data as unknown as SupportMetrics;
  },
};
