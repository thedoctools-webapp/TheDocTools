/**
 * Phase 11 | Customer Success Platform | shared contracts.
 *
 * Boundary rules encoded here:
 * - CRM owns contacts/companies. We only store references (`contact_id`, `company_id`).
 * - Billing owns plans/subscriptions. We only read plan slugs for SLA/health signals.
 * - CMS owns knowledge content. We only store article references + engagement signals.
 */

export type TicketSource =
  | "portal"
  | "email"
  | "chat"
  | "api"
  | "admin"
  | "contact_form"
  | "monitoring"
  | "ai_assistant";

export const TICKET_SOURCES: TicketSource[] = [
  "portal",
  "email",
  "chat",
  "api",
  "admin",
  "contact_form",
  "monitoring",
  "ai_assistant",
];

export type StatusCategory = "open" | "pending" | "resolved" | "closed";

export interface TicketStatus {
  id: string;
  slug: string;
  label: string;
  category: StatusCategory;
  position: number;
  is_default: boolean;
  pauses_sla: boolean;
  is_terminal: boolean;
  is_active: boolean;
}

export interface TicketPriority {
  id: string;
  slug: string;
  label: string;
  weight: number;
  color: string | null;
  is_default: boolean;
  is_active: boolean;
}

export type AssignmentStrategy =
  | "manual"
  | "round_robin"
  | "skill_based"
  | "load_based"
  | "priority_based";

export interface SupportQueue {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  team_id: string | null;
  assignment_strategy: AssignmentStrategy;
  required_skills: string[];
  match_rules: Record<string, unknown>;
  position: number;
  is_default: boolean;
  is_active: boolean;
}

export type AgentAvailability = "available" | "busy" | "away" | "offline";

export interface Agent {
  id: string;
  user_id: string;
  display_name: string | null;
  team_id: string | null;
  skills: string[];
  languages: string[];
  max_concurrent_tickets: number;
  max_concurrent_chats: number;
  availability: AgentAvailability;
  working_hours: Record<string, unknown>;
  timezone: string;
  is_active: boolean;
  last_seen_at: string | null;
}

export interface SupportTeam {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  routing_strategy: AssignmentStrategy;
  is_active: boolean;
}

export interface Ticket {
  id: string;
  reference: number;
  subject: string;
  description: string | null;
  status_slug: string;
  priority_slug: string;
  category: string | null;
  tags: string[];
  source: TicketSource;
  source_ref: string | null;
  queue_id: string | null;
  team_id: string | null;
  assignee_id: string | null;
  requester_id: string | null;
  requester_email: string | null;
  requester_name: string | null;
  contact_id: string | null;
  company_id: string | null;
  org_id: string | null;
  tool_slug: string | null;
  incident_id: string | null;
  parent_ticket_id: string | null;
  sla_policy_id: string | null;
  first_response_due_at: string | null;
  resolution_due_at: string | null;
  first_responded_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  reopened_count: number;
  sla_paused_at: string | null;
  sla_paused_ms: number;
  first_response_breached: boolean;
  resolution_breached: boolean;
  breach_reason: string | null;
  last_customer_reply_at: string | null;
  last_agent_reply_at: string | null;
  ai_summary: string | null;
  ai_sentiment: string | null;
  ai_intent: string | null;
  ai_confidence: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export type MessageVisibility = "public" | "internal";
export type MessageAuthorType = "customer" | "agent" | "system" | "ai";

export interface TicketMessage {
  id: string;
  ticket_id: string;
  author_id: string | null;
  author_type: MessageAuthorType;
  visibility: MessageVisibility;
  channel: string;
  body: string;
  mentions: string[];
  delivery_status: string;
  ai_generated: boolean;
  created_at: string;
}

export interface SlaPolicy {
  id: string;
  name: string;
  description: string | null;
  priority_slug: string | null;
  plan_slug: string | null;
  company_id: string | null;
  business_hours_id: string | null;
  first_response_minutes: number;
  resolution_minutes: number;
  next_response_minutes: number | null;
  escalate_after_minutes: number | null;
  position: number;
  is_active: boolean;
}

export type ChatStatus =
  | "queued"
  | "active"
  | "transferred"
  | "escalated"
  | "ended"
  | "abandoned";

export interface Chat {
  id: string;
  visitor_id: string | null;
  customer_id: string | null;
  contact_id: string | null;
  company_id: string | null;
  agent_id: string | null;
  team_id: string | null;
  status: ChatStatus;
  language: string | null;
  priority_slug: string;
  tool_slug: string | null;
  page_url: string | null;
  queued_at: string;
  accepted_at: string | null;
  ended_at: string | null;
  transfer_count: number;
  escalated_ticket_id: string | null;
  offline: boolean;
}

export interface ChatMessage {
  id: string;
  chat_id: string;
  author_id: string | null;
  author_type: "visitor" | "customer" | "agent" | "system" | "ai";
  body: string;
  attachment_path: string | null;
  delivery_status: string;
  created_at: string;
}

export type FeedbackType =
  | "suggestion"
  | "bug"
  | "product"
  | "service"
  | "praise"
  | "complaint";

export const FEEDBACK_TYPES: FeedbackType[] = [
  "suggestion",
  "bug",
  "product",
  "service",
  "praise",
  "complaint",
];

export interface Feedback {
  id: string;
  user_id: string | null;
  company_id: string | null;
  feedback_type: FeedbackType;
  category: string | null;
  rating: number | null;
  comment: string | null;
  tool_slug: string | null;
  feature_area: string | null;
  ticket_id: string | null;
  feature_request_id: string | null;
  source: string;
  sentiment: string | null;
  status: string;
  created_at: string;
}

export type RoadmapState =
  | "submitted"
  | "under_review"
  | "planned"
  | "in_development"
  | "beta"
  | "released"
  | "declined"
  | "duplicate";

export const ROADMAP_STATES: RoadmapState[] = [
  "submitted",
  "under_review",
  "planned",
  "in_development",
  "beta",
  "released",
  "declined",
  "duplicate",
];

export type NpsClassification = "promoter" | "passive" | "detractor";

export interface NpsResponse {
  id: string;
  campaign_id: string | null;
  user_id: string | null;
  company_id: string | null;
  score: number;
  classification: NpsClassification;
  comment: string | null;
  segment: string | null;
  created_at: string;
}

export interface CsatResponse {
  id: string;
  survey_type: string;
  ticket_id: string | null;
  chat_id: string | null;
  user_id: string | null;
  agent_id: string | null;
  team_id: string | null;
  score: number;
  comment: string | null;
  created_at: string;
}

export type HealthStatus = "healthy" | "stable" | "at_risk" | "critical";
export type RiskLevel = "low" | "medium" | "high" | "critical";

export interface HealthSignalDef {
  key: string;
  weight: number;
  source: string;
  direction: "positive" | "negative";
}

export interface HealthModel {
  id: string;
  name: string;
  description: string | null;
  signals: HealthSignalDef[];
  thresholds: { healthy: number; stable: number; at_risk: number };
  is_active: boolean;
}

export interface HealthScore {
  id: string;
  model_id: string | null;
  subject_type: string;
  company_id: string | null;
  user_id: string | null;
  score: number;
  status: HealthStatus;
  risk_level: RiskLevel;
  trend: "up" | "down" | "flat";
  previous_score: number | null;
  signal_breakdown: Record<string, number>;
  computed_at: string;
}

export type EscalationType =
  | "support"
  | "technical"
  | "billing"
  | "security"
  | "product"
  | "executive";

export const ESCALATION_TYPES: EscalationType[] = [
  "support",
  "technical",
  "billing",
  "security",
  "product",
  "executive",
];

export interface Escalation {
  id: string;
  ticket_id: string | null;
  company_id: string | null;
  escalation_type: EscalationType;
  severity: "low" | "medium" | "high" | "critical";
  reason: string;
  owner_id: string | null;
  team_id: string | null;
  incident_id: string | null;
  status: "open" | "acknowledged" | "investigating" | "resolved";
  sla_due_at: string | null;
  acknowledged_at: string | null;
  resolved_at: string | null;
  resolution: string | null;
  created_at: string;
}

export interface SuccessPlan {
  id: string;
  company_id: string | null;
  contact_id: string | null;
  name: string;
  objective: string | null;
  owner_id: string | null;
  status: string;
  health_status: string | null;
  start_date: string | null;
  target_date: string | null;
  progress_pct: number;
  risks: unknown[];
  outcomes: unknown[];
}

export type AutomationTrigger =
  | "ticket_created"
  | "ticket_updated"
  | "priority_changed"
  | "customer_replied"
  | "agent_replied"
  | "sla_approaching"
  | "sla_breached"
  | "ticket_inactive"
  | "ticket_reopened";

export const AUTOMATION_TRIGGERS: AutomationTrigger[] = [
  "ticket_created",
  "ticket_updated",
  "priority_changed",
  "customer_replied",
  "agent_replied",
  "sla_approaching",
  "sla_breached",
  "ticket_inactive",
  "ticket_reopened",
];

export type AutomationActionKind =
  | "assign_agent"
  | "assign_team"
  | "set_priority"
  | "add_tag"
  | "notify"
  | "escalate"
  | "create_task"
  | "send_webhook"
  | "ai_analyze";

export const AUTOMATION_ACTIONS: AutomationActionKind[] = [
  "assign_agent",
  "assign_team",
  "set_priority",
  "add_tag",
  "notify",
  "escalate",
  "create_task",
  "send_webhook",
  "ai_analyze",
];

export interface AutomationCondition {
  field: string;
  op: "eq" | "neq" | "in" | "gt" | "lt" | "contains";
  value: unknown;
}

export interface AutomationAction {
  kind: AutomationActionKind;
  params: Record<string, unknown>;
}

export interface SupportAutomation {
  id: string;
  name: string;
  description: string | null;
  trigger_type: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  position: number;
  is_enabled: boolean;
  last_run_at: string | null;
  last_error: string | null;
}

/** Domain events published to the central outbox (`aggregate = customer_success`). */
export const CS_EVENTS = [
  "TicketCreated",
  "TicketAssigned",
  "TicketUpdated",
  "TicketResolved",
  "TicketClosed",
  "TicketReopened",
  "SLAApproaching",
  "SLABreached",
  "ChatStarted",
  "ChatEnded",
  "ChatEscalated",
  "FeedbackSubmitted",
  "FeatureRequestCreated",
  "FeatureRequestVoted",
  "CSATSubmitted",
  "NPSSubmitted",
  "CustomerHealthChanged",
  "CustomerAtRisk",
  "EscalationCreated",
  "EscalationResolved",
  "KnowledgeArticleViewed",
  "KnowledgeArticleHelpful",
  "KnowledgeArticleUnhelpful",
] as const;
export type CsEvent = (typeof CS_EVENTS)[number];
