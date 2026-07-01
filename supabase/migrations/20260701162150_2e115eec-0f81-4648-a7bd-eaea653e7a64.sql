
CREATE TABLE public.email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  subject text NOT NULL,
  html_body text NOT NULL,
  text_body text,
  variables jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_templates TO authenticated;
GRANT ALL ON public.email_templates TO service_role;
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read templates" ON public.email_templates FOR SELECT
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "admins manage templates" ON public.email_templates FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE TRIGGER trg_email_templates_updated BEFORE UPDATE ON public.email_templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_email text NOT NULL,
  from_email text,
  template_slug text,
  subject text,
  status text NOT NULL DEFAULT 'queued',
  provider text NOT NULL DEFAULT 'resend',
  provider_message_id text,
  error text,
  variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
GRANT SELECT ON public.email_logs TO authenticated;
GRANT ALL ON public.email_logs TO service_role;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read email logs" ON public.email_logs FOR SELECT
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE INDEX idx_email_logs_status_time ON public.email_logs(status, created_at DESC);
CREATE INDEX idx_email_logs_to ON public.email_logs(to_email, created_at DESC);

INSERT INTO public.email_templates (slug, name, subject, html_body, text_body, variables) VALUES
  ('welcome', 'Welcome Email', 'Welcome to DocTools 👋',
    '<h1>Welcome, {{name}}!</h1><p>Thanks for signing up. All 381+ tools are free during beta.</p>',
    'Welcome, {{name}}! Thanks for signing up.', '["name"]'::jsonb),
  ('password_reset', 'Password Reset', 'Reset your DocTools password',
    '<p>Click <a href="{{reset_url}}">here</a> to reset your password. This link expires in 1 hour.</p>',
    'Reset your password: {{reset_url}}', '["reset_url"]'::jsonb),
  ('contact_confirmation', 'Contact Form Confirmation', 'We received your message',
    '<p>Hi {{name}}, thanks for reaching out. We''ll get back to you within 24 hours.</p>',
    'Hi {{name}}, thanks for reaching out.', '["name"]'::jsonb);
