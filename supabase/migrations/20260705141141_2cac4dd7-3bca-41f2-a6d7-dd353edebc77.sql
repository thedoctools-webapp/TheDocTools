
GRANT INSERT ON public.enterprise_quotes TO anon, authenticated;
CREATE POLICY "Anyone submits enterprise quote"
  ON public.enterprise_quotes FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'new'
    AND char_length(company_name) BETWEEN 1 AND 200
    AND char_length(contact_email) BETWEEN 3 AND 200
    AND quoted_price_cents IS NULL
    AND quoted_at IS NULL
  );
