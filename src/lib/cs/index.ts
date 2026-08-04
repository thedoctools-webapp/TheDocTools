// Phase 11 | Customer Success Platform surface
export * from "./types";
export * from "./sla";
export * from "./assignment";
export * from "./health";
export * from "./automation";
export {
  config,
  agents,
  tickets,
  chat,
  feedback,
  surveys,
  health as healthData,
  success,
  escalations,
  automations,
  analytics,
} from "./data";
export type { TicketFilter, SupportMetrics } from "./data";
