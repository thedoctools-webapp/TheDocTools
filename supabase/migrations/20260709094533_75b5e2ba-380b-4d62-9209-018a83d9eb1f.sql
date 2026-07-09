
CREATE POLICY "Anyone can request a quote"
  ON public.enterprise_quotes FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'new' AND quoted_price_cents IS NULL AND quoted_at IS NULL);
GRANT INSERT ON public.enterprise_quotes TO anon;
