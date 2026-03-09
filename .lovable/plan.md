

# OAuth Fix + Phase 2 & 3 Implementation Plan

## Important: OAuth Provider Compatibility

This project runs on **Lovable Cloud**, which has specific OAuth constraints:
- **Google OAuth**: Supported and managed automatically (no config needed)
- **GitHub OAuth**: **Not supported** on Lovable Cloud

The current code uses `supabase.auth.signInWithOAuth()` which won't work. It must use `lovable.auth.signInWithOAuth()` for Google. GitHub buttons need to be removed.

---

## Step 1: Fix Google OAuth + Remove GitHub

### Changes:
1. **Use the Configure Social Login tool** to generate the `src/integrations/lovable/` module for Google
2. **`src/contexts/AuthContext.tsx`** — Replace `supabase.auth.signInWithOAuth` with `lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin })`. Remove `"github"` from the provider type.
3. **`src/pages/Login.tsx`** — Remove GitHub OAuth button, keep Google only
4. **`src/pages/Register.tsx`** — Same: remove GitHub button

---

## Step 2: Phase 2 — Team/Workspace Management

### Database (migration):
```sql
-- workspaces table
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);

-- workspace_members table
create table public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text default 'member',
  invited_email text,
  status text default 'pending',
  created_at timestamptz default now(),
  unique(workspace_id, user_id)
);
```
- RLS policies: owners/admins manage members, members read own workspace
- Trigger: auto-create a default workspace on user signup
- Validation trigger for role/status values (not CHECK constraints)

### New files:
- `src/pages/admin/TeamManagement.tsx` — List members, invite by email, change roles, remove
- `src/pages/admin/WorkspaceSettings.tsx` — Rename workspace
- `src/components/InviteMemberDialog.tsx` — Dialog to invite via email
- `src/hooks/useWorkspace.ts` — Hook to fetch current workspace + members

### Modified files:
- `src/App.tsx` — Add `/team` and `/workspace-settings` protected routes
- `src/pages/Dashboard.tsx` — Add team section card with member count + link

---

## Step 3: Phase 3 — Analytics + SEO

### Analytics — Database:
```sql
create table public.tool_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  tool_name text not null,
  created_at timestamptz default now()
);
```
- RLS: users read own usage, insert own usage

### Analytics — New files:
- `src/pages/admin/Analytics.tsx` — Recharts dashboard (daily usage line chart, top tools bar chart, stats cards)
- `src/hooks/useAnalytics.ts` — Query tool_usage data with date filters
- `src/lib/trackToolUsage.ts` — Helper function to log usage from tool pages

### SEO — New files:
- `src/components/SEOHead.tsx` — Component using `document.title` and meta tag manipulation for title, description, canonical URL, Open Graph, JSON-LD structured data
- `src/lib/seoConfig.ts` — Metadata map for all 37+ tool pages (title, description, keywords)
- Update `public/robots.txt` with sitemap reference
- `public/sitemap.xml` — Static sitemap listing all tool URLs

### SEO — Modified files:
- Every tool page gets `<SEOHead>` component with unique metadata
- `src/pages/Index.tsx` — Add homepage SEO metadata

### Modified files for analytics tracking:
- Tool pages — Add `trackToolUsage()` call on file processing

---

## Implementation order:
1. Fix OAuth (quick, unblocks login)
2. Phase 2: Team management (DB + UI)
3. Phase 3: Analytics + SEO (DB + UI + meta tags)

