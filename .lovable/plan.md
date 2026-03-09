

# Enterprise PDF Platform — Incremental Build Plan

This is a very large request covering 16+ feature areas. Many items (Redis, Kubernetes, Docker, desktop/mobile apps, browser extensions, real SSO, GitHub OAuth) are **not possible** in Lovable's architecture (React + Vite frontend, Supabase backend). I'll focus on everything that IS buildable and organize it into prioritized batches.

## What Already Exists
- Auth system (email + Google OAuth)
- Profiles, user_roles, workspaces, workspace_members tables
- Tool usage tracking (table + helper, but not wired to any tool page)
- SEO config + SEOHead component (exists but not used on any page)
- Analytics dashboard with Recharts
- 37+ tool pages (Merge, Split, Compress, Rotate, Convert, Edit, Security, Image tools)
- Pricing page, Dashboard, Profile, Team Management, Workspace Settings

## What Cannot Be Built in Lovable
- GitHub OAuth (not supported on Lovable Cloud)
- SSO/SAML (not available)
- Redis, RabbitMQ, Docker, Kubernetes infrastructure
- Desktop app, mobile app, browser extension
- Real malware scanning, CDN configuration
- Horizontal scaling / background workers

---

## Batch 1: Wire Up SEO + Analytics Tracking (Quick Wins)

**Goal**: Make existing SEOHead and trackToolUsage actually work across all 37+ tool pages.

1. **Update `ToolPageLayout.tsx`** to accept an optional `href` prop, auto-lookup SEO metadata from `seoConfig`, render `<SEOHead>` with title/description/JSON-LD structured data, and call `trackToolUsage(toolName)` on mount.
2. This single change propagates to ALL tool pages without editing each one individually.
3. Add JSON-LD `SoftwareApplication` schema to each tool page for Google rich results.

---

## Batch 2: New AI-Powered Tools

Add missing tools using Lovable AI (no API key needed):

| Tool | Implementation |
|------|---------------|
| **PDF to Text** | Extract text from PDF pages using pdf-lib + canvas |
| **Summarize PDF** | Extract text → send to Lovable AI (gemini-2.5-flash) for summary |
| **Translate PDF** | Extract text → Lovable AI translation → display result |
| **AI Document Search** | Extract text → Lovable AI Q&A over document content |
| **Extract Tables** | Extract text with table detection → structured output |

Each tool: new page file, route in App.tsx, entry in toolCategories.ts, SEO config entry.

---

## Batch 3: Document Storage & File History

**Database**: New tables `file_history` (user_id, file_name, tool_used, file_size, created_at) and storage bucket `user-files`.

**Features**:
- Track every file processed in `file_history` table
- Dashboard shows recent file history
- Optional "Save to cloud" button on download results
- File library page (`/files`) to browse saved files

---

## Batch 4: Admin Dashboard & User Management

**New page**: `/admin` with tabs for:
- **User Management**: List all users (profiles table), view usage stats, assign roles
- **System Logs**: View tool_usage across all users (admin-only RLS)
- **Plan Management**: View user subscription status

**Database**: Admin RLS policies using `has_role(auth.uid(), 'admin')` for cross-user data access.

---

## Batch 5: Workflow Automation Builder

**Database**: New `workflows` table (id, user_id, name, steps JSONB, created_at).

**UI**: Visual workflow builder page (`/workflows`):
- Drag-drop steps: Upload → Compress → Watermark → Convert → Download
- Save/load workflows
- Execute workflow: chain tool operations sequentially on uploaded file
- All processing happens client-side using existing pdf-lib logic

---

## Batch 6: REST API via Edge Functions

Create edge functions for programmatic access:
- `POST /functions/v1/merge-pdf` — merge uploaded PDFs
- `POST /functions/v1/compress-pdf` — compress PDF
- `POST /functions/v1/convert` — convert between formats

**Database**: `api_keys` table (user_id, key_hash, name, rate_limit, created_at).
**UI**: API keys management page, usage dashboard, documentation page.

Note: Edge functions have size/timeout limits. Heavy processing may not be viable server-side.

---

## Batch 7: Enhanced Pricing with Stripe

- Enable Stripe integration for subscription payments
- Wire Free/Pro/Enterprise plans to actual Stripe products
- Usage limits enforcement: check `tool_usage` count against plan limits before processing
- Show upgrade prompts when limits reached

---

## Recommended Implementation Order

**Start with Batch 1** (SEO + tracking wiring) — highest impact, lowest effort. Then Batch 3 (file history) and Batch 2 (AI tools) in parallel. Batches 4-7 follow based on priority.

Shall I proceed with Batch 1 first?

