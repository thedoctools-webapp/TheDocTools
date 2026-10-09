GRANT SELECT ON public.plans TO anon, authenticated;
GRANT ALL ON public.plans TO service_role;
DROP POLICY IF EXISTS "plans public read active" ON public.plans;
CREATE POLICY "plans public read active" ON public.plans FOR SELECT TO anon, authenticated USING (is_active = true);