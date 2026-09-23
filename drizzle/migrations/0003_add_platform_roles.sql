-- Phase 1 | Permission spine: add the nine platform roles to app_role.
-- Additive only; existing values are untouched.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'content_editor';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'seo_specialist';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'growth_marketing';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'developer_partner';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'subscriber_free';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'subscriber_pro';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'subscriber_team';
