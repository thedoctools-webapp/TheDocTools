
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'super_admin'       AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'super_admin'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'manager'           AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'manager'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'editor'            AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'editor'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'author'            AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'author'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'support'           AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'support'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'developer'         AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'developer'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'billing_manager'   AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'billing_manager'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'marketing_manager' AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'marketing_manager'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'ai_manager'        AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'ai_manager'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'premium_user'      AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'premium_user'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'enterprise'        AND enumtypid = 'public.app_role'::regtype) THEN ALTER TYPE public.app_role ADD VALUE 'enterprise'; END IF;
END $$;
