

# Enterprise Backend System — Full Plan

This is a large build. I recommend splitting it into **3 phases** to avoid overwhelming changes. This plan covers all three but we'll implement **Phase 1 first**.

---

## Prerequisites

**You must connect an external Supabase project first.** Go to Project Settings → Integrations → Supabase and connect your project. Once connected, I can create the database schema and wire up auth.

You'll also need to enable Google and GitHub OAuth providers in your Supabase dashboard (Authentication → Providers).

---

## Phase 1: Auth + Profiles + Protected Routes

### Database Schema (Supabase migrations)

**1. `profiles` table**
```sql
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  bio text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
-- RLS: users read/update own profile
-- Trigger: auto-create profile on signup
```

**2. `user_roles` table** (separate from profiles for security)
```sql
create type public.app_role as enum ('admin', 'moderator', 'user');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
-- Security definer function: has_role(user_id, role)
```

### New Files
| File | Purpose |
|------|---------|
| `src/integrations/supabase/client.ts` | Supabase client (auto-generated on connect) |
| `src/contexts/AuthContext.tsx` | Auth provider with `onAuthStateChange`, session state, login/logout/register functions |
| `src/components/ProtectedRoute.tsx` | Redirect to `/login` if not authenticated |
| `src/pages/ResetPassword.tsx` | Password reset form (required for forgot-password flow) |
| `src/pages/ForgotPassword.tsx` | Send reset email |
| `src/pages/Profile.tsx` | View/edit profile (avatar, name, bio) |

### Modified Files
| File | Changes |
|------|---------|
| `src/App.tsx` | Wrap in `AuthProvider`, add protected routes, new pages |
| `src/pages/Login.tsx` | Wire up `signInWithPassword`, `signInWithOAuth` (Google/GitHub), form validation with zod |
| `src/pages/Register.tsx` | Wire up `signUp`, OAuth, validation |
| `src/pages/Dashboard.tsx` | Fetch real user data, show profile info |
| `src/components/Header.tsx` | Show user avatar + dropdown (logout, profile, dashboard) when logged in; hide Login/Register buttons |

---

## Phase 2: Team/Workspace Management

### Database Schema
```sql
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);

create table public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text default 'member' check (role in ('owner','admin','member')),
  invited_email text,
  status text default 'pending' check (status in ('pending','active','removed')),
  created_at timestamptz default now(),
  unique(workspace_id, user_id)
);
```

### New Pages
- `src/pages/admin/TeamManagement.tsx` — Invite members by email, manage roles, remove members
- `src/pages/admin/WorkspaceSettings.tsx` — Rename workspace, transfer ownership
- `src/components/InviteMemberDialog.tsx` — Modal to invite via email

---

## Phase 3: Analytics + SEO

### Analytics Dashboard (`src/pages/admin/Analytics.tsx`)
- Track tool usage per user (store in `tool_usage` table: user_id, tool_name, timestamp)
- Charts with Recharts (already installed): daily/weekly usage, most popular tools, user growth
- Stats cards: total users, active today, files processed

### SEO System
- `src/components/SEOHead.tsx` — Dynamic `<Helmet>` component for meta tags (title, description, og:image, canonical URL) per page
- Install `react-helmet-async`
- `src/lib/seoConfig.ts` — SEO metadata map for all 37+ tool pages
- Structured data (JSON-LD) for SoftwareApplication schema
- Auto-generate `sitemap.xml` route
- Update `robots.txt` with sitemap reference

### New Pages
- `src/pages/admin/Analytics.tsx` — Usage charts + user stats
- `src/pages/admin/AdminLayout.tsx` — Sidebar layout for admin pages

---

## Implementation Order

**Phase 1 is what we build first** — it's the foundation everything else depends on. Phases 2 and 3 build on top once auth is working.

**Immediate next step:** Connect your Supabase project so I can create the database schema and wire up authentication.

