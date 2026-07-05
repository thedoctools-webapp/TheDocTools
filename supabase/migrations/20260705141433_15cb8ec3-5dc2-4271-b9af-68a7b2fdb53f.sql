
GRANT INSERT ON public.error_reports TO anon, authenticated;
CREATE POLICY "Anyone submits error report"
  ON public.error_reports FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    service = 'web'
    AND char_length(message) BETWEEN 1 AND 500
    AND resolved IS NOT TRUE
  );
