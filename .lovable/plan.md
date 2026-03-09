

# Enterprise Dashboard for DocTools

## Important Constraints

This project runs on **React + Vite + Tailwind + Lovable Cloud** (not Next.js/Express/Redis). The plan adapts your requirements to this stack while delivering the same functionality.

## Architecture

A new sidebar-based dashboard layout at `/dashboard/*` routes, replacing the current single-page dashboard. Uses the existing Shadcn Sidebar component.

```text
/dashboard           → Overview (stats, charts, activity)
/dashboard/files     → Files Management
/dashboard/tools     → Tools Management (admin)
/dashboard/users     → Users Management (admin)
/dashboard/team      → Workspace & Team
/dashboard/api       → API Keys & Usage
/dashboard/billing   → Subscription & Billing
/dashboard/analytics → Analytics (enhanced)
/dashboard/system    → System Monitoring (admin)
/dashboard/settings  → Settings & Theme
```

## Database Changes (Migrations)

New tables needed:

1. **`user_files`** — uploaded files tracking (id, user_id, file_name, file_size, tool_used, status, storage_path, created_at)
2. **`api_keys`** — developer API keys (id, user_id, key_hash, name, rate_limit, last_used_at, created_at, revoked)
3. **`activity_logs`** — audit trail (id, user_id, action, resource_type, resource_id, metadata jsonb, created_at)
4. **`subscriptions`** — user plans (id, user_id, plan, status, started_at, expires_at)

Storage bucket: `user-files` for uploaded documents.

RLS policies on all tables scoped to `auth.uid()` for regular users, admin bypass via `has_role()`.

## New Components

### Layout
- **`DashboardLayout.tsx`** — Sidebar + main content area using SidebarProvider
- **`DashboardSidebar.tsx`** — Navigation with role-based menu items (Overview, Files, Tools, Users, Team, API, Billing, Analytics, System, Settings)

### Pages (10 new pages)
1. **DashboardOverview** — Stat cards (files processed, users, tool usage, storage), daily volume chart, active users chart, tool popularity pie chart, system health indicators
2. **FilesManagement** — Data table of user files, preview/download/delete actions, processing history
3. **ToolsManagement** — Admin: enable/disable tools, usage analytics per tool, error rates, performance metrics
4. **UsersManagement** — Admin: list all users from profiles table, suspend (via user_roles), upgrade plans, activity logs
5. **TeamDashboard** — Refactored existing team/workspace pages into dashboard layout
6. **ApiManagement** — Generate/revoke API keys, usage chart, request logs
7. **BillingPage** — Current plan display, billing history, upgrade options
8. **EnhancedAnalytics** — Tool popularity, conversion rates, usage trends, error monitoring charts
9. **SystemMonitoring** — Admin: simulated server status, job queue, processing times, storage capacity
10. **DashboardSettings** — Theme switcher (Ocean, Purple, Sunset, Dark Tech), notification preferences

### Reusable Components
- **`StatCard.tsx`** — Animated stat card with icon, value, trend
- **`DataTable.tsx`** — Sortable/filterable table component
- **`ActivityFeed.tsx`** — Recent activity timeline
- **`FilePreviewCard.tsx`** — File thumbnail with actions
- **`NotificationCenter.tsx`** — Bell icon dropdown with notifications

## Theme System

Extend existing `useAppTheme.ts` palette system (already has ocean, purple, sunset, dark-tech) to be accessible from dashboard settings page.

## Role-Based Access

- **Admin**: Sees all sections (Tools Mgmt, Users Mgmt, System Monitoring)
- **Team Manager** (moderator role): Sees Team, Files, Analytics, API
- **Regular User**: Sees Overview, Files, Billing, Settings

Uses existing `useUserRole` hook extended to check for `moderator` role too.

## Routing Changes

Update `App.tsx` to add nested routes under `/dashboard/*` wrapped with `ProtectedRoute`. Admin-only sub-routes wrapped with `AdminRoute`.

## Implementation Order

1. Database migrations (4 new tables + storage bucket + RLS)
2. DashboardLayout + DashboardSidebar components
3. DashboardOverview page with stat cards and charts
4. FilesManagement with data table
5. UsersManagement (admin) with profiles listing
6. ToolsManagement (admin) with analytics
7. Enhanced Analytics page
8. API Management page
9. Billing page
10. System Monitoring page
11. Settings page with theme switcher
12. Activity logging (insert into activity_logs on key actions)
13. NotificationCenter component
14. Update App.tsx routing

## Files Changed/Created

- **New**: ~15 page components in `src/pages/dashboard/`
- **New**: ~8 reusable components in `src/components/dashboard/`
- **New**: 2-3 hooks (`useFiles`, `useActivityLog`, `useApiKeys`)
- **Modified**: `App.tsx` (new routes), `useUserRole.ts` (moderator support)
- **Database**: 4 new tables, 1 storage bucket, RLS policies

