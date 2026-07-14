
-- Marketplace admin: featured flag + admin moderation + public review reads
ALTER TABLE public.marketplace_listings
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_marketplace_listings_featured
  ON public.marketplace_listings(is_featured) WHERE is_featured = true;

CREATE INDEX IF NOT EXISTS idx_listing_installs_listing
  ON public.listing_installs(listing_id);

-- Admins/moderators can moderate (update status, toggle featured) any listing
DROP POLICY IF EXISTS "Admins moderate listings" ON public.marketplace_listings;
CREATE POLICY "Admins moderate listings" ON public.marketplace_listings
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'moderator'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'moderator'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

-- Anyone can read reviews of published listings
DROP POLICY IF EXISTS "Public reads reviews of published listings" ON public.listing_reviews;
CREATE POLICY "Public reads reviews of published listings" ON public.listing_reviews
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.marketplace_listings ml
      WHERE ml.id = listing_reviews.listing_id AND ml.status = 'published'
    )
  );

GRANT SELECT ON public.listing_reviews TO anon;
