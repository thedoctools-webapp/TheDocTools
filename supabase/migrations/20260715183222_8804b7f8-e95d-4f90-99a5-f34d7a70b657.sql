
DO $$
DECLARE
  v_tax_id UUID; v_parent_id UUID; v_existing UUID; cat RECORD; sub RECORD;
BEGIN
  SELECT id INTO v_tax_id FROM public.taxonomies WHERE code = 'tools' AND tenant_id IS NULL LIMIT 1;
  IF v_tax_id IS NULL THEN
    INSERT INTO public.taxonomies (code, name, description, kind, is_system, max_depth, default_locale, supported_locales, status)
    VALUES ('tools', 'Tool Categories', 'Primary taxonomy for tool discovery and navigation', 'tool', true, 5, 'en', ARRAY['en'], 'published')
    RETURNING id INTO v_tax_id;
  END IF;

  FOR cat IN
    SELECT * FROM (VALUES
      ('pdf','PDF tools','Free, private PDF tools that run in your browser.',1),
      ('image','Image tools','Convert, compress, resize, and edit images privately.',2),
      ('document','Document tools','Convert and process Word, Excel, PowerPoint privately.',3),
      ('data','Data tools','Convert between CSV, JSON, and Excel formats.',4),
      ('developer','Developer tools','Browser-based utilities for developers.',5),
      ('text','Text tools','Transform, count, and clean text.',6),
      ('design','Design tools','Work with SVGs, palettes, collages, and social formats.',7)
    ) AS t(slug, name, summary, sort_order)
  LOOP
    SELECT id INTO v_existing FROM public.category_nodes
     WHERE taxonomy_id = v_tax_id AND parent_id IS NULL AND slug = cat.slug LIMIT 1;
    IF v_existing IS NULL THEN
      INSERT INTO public.category_nodes (
        taxonomy_id, parent_id, slug, internal_name, display_name,
        short_description, sort_order, status, visibility, is_system, published_at
      )
      VALUES (v_tax_id, NULL, cat.slug, cat.slug, cat.name, cat.summary, cat.sort_order,
              'published', 'public', true, now());
    END IF;
  END LOOP;

  FOR sub IN
    SELECT * FROM (VALUES
      ('pdf','convert','Convert PDF','Convert PDFs to and from Word, Excel, JPG, PNG, and more.',1),
      ('pdf','organize','Organize PDF','Merge, split, extract, reorder, and remove PDF pages.',2),
      ('pdf','optimize','Optimize PDF','Compress, repair, and shrink PDF file size.',3),
      ('pdf','edit','Edit PDF','Annotate, highlight, redact, add text to PDFs.',4),
      ('pdf','secure','Secure PDF','Protect, unlock, sign, and validate PDF documents.',5),
      ('image','convert','Convert image','Convert between JPG, PNG, WebP, HEIC, SVG, GIF, BMP.',1),
      ('image','compress','Compress image','Shrink image file size while preserving quality.',2),
      ('image','edit','Edit image','Crop, resize, rotate, flip, blur, adjust images.',3),
      ('image','analyze','Analyze image','Inspect image metadata, DPI, color palette.',4),
      ('document','word','Word tools','Convert, split, process Microsoft Word documents.',1),
      ('document','excel','Excel tools','Convert, split, merge, extract data from Excel.',2),
      ('document','powerpoint','PowerPoint tools','Convert, split, compress PowerPoint presentations.',3),
      ('data','convert','Convert data','Convert between CSV, JSON, and Excel formats.',1),
      ('developer','encode','Encoding tools','Encode and decode Base64, URLs, other formats.',1),
      ('developer','hash','Hashing tools','Generate cryptographic hashes locally.',2),
      ('developer','format','Formatters','Format, validate, beautify JSON, HTML, code.',3),
      ('text','transform','Transform text','Change case, dedupe, reshape text.',1),
      ('design','svg','SVG tools','Convert SVGs to raster and back.',1),
      ('design','social','Social media tools','Create Instagram stories, collages, social assets.',2)
    ) AS t(parent_slug, slug, name, summary, sort_order)
  LOOP
    SELECT id INTO v_parent_id FROM public.category_nodes
     WHERE taxonomy_id = v_tax_id AND parent_id IS NULL AND slug = sub.parent_slug LIMIT 1;
    IF v_parent_id IS NULL THEN CONTINUE; END IF;

    SELECT id INTO v_existing FROM public.category_nodes
     WHERE taxonomy_id = v_tax_id AND parent_id = v_parent_id AND slug = sub.slug LIMIT 1;
    IF v_existing IS NULL THEN
      INSERT INTO public.category_nodes (
        taxonomy_id, parent_id, slug, internal_name, display_name,
        short_description, sort_order, status, visibility, is_system, published_at
      )
      VALUES (v_tax_id, v_parent_id, sub.slug, sub.parent_slug || '-' || sub.slug, sub.name,
              sub.summary, sub.sort_order, 'published', 'public', true, now());
    END IF;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.get_category_tree(_taxonomy_code TEXT DEFAULT 'tools')
RETURNS TABLE (
  id UUID, parent_id UUID, slug TEXT, display_name TEXT,
  short_description TEXT, icon TEXT, emoji TEXT, color TEXT,
  depth INTEGER, path TEXT, sort_order INTEGER,
  status public.category_status, visibility public.category_visibility,
  is_featured BOOLEAN, child_count BIGINT
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT n.id, n.parent_id, n.slug, n.display_name, n.short_description,
         n.icon, n.emoji, n.color, n.depth, n.path, n.sort_order,
         n.status, n.visibility, n.is_featured,
         (SELECT count(*) FROM public.category_nodes c
           WHERE c.parent_id = n.id AND c.deleted_at IS NULL) AS child_count
  FROM public.category_nodes n
  JOIN public.taxonomies t ON t.id = n.taxonomy_id
  WHERE t.code = _taxonomy_code AND n.deleted_at IS NULL
  ORDER BY n.depth ASC, n.sort_order ASC, n.display_name ASC;
$$;

CREATE OR REPLACE FUNCTION public.get_category_path(_node_id UUID)
RETURNS TABLE (id UUID, slug TEXT, display_name TEXT, depth INTEGER)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT n.id, n.slug, n.display_name, n.depth
  FROM public.category_closure c
  JOIN public.category_nodes n ON n.id = c.ancestor_id
  WHERE c.descendant_id = _node_id AND n.deleted_at IS NULL
  ORDER BY c.depth DESC;
$$;

CREATE OR REPLACE FUNCTION public.move_node(_node_id UUID, _new_parent_id UUID)
RETURNS public.category_nodes
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_node public.category_nodes;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')) THEN
    RAISE EXCEPTION 'Not authorized to move category nodes';
  END IF;
  IF _new_parent_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.category_closure
     WHERE ancestor_id = _node_id AND descendant_id = _new_parent_id
  ) THEN
    RAISE EXCEPTION 'Cannot move a node into its own descendant';
  END IF;
  UPDATE public.category_nodes
     SET parent_id = _new_parent_id, updated_by = auth.uid(), updated_at = now()
   WHERE id = _node_id
  RETURNING * INTO v_node;
  RETURN v_node;
END $$;

CREATE OR REPLACE FUNCTION public.reorder_siblings(_parent_id UUID, _ordered_ids UUID[])
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id UUID; v_idx INTEGER := 0;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')) THEN
    RAISE EXCEPTION 'Not authorized to reorder category nodes';
  END IF;
  FOREACH v_id IN ARRAY _ordered_ids LOOP
    v_idx := v_idx + 1;
    UPDATE public.category_nodes
       SET sort_order = v_idx, updated_by = auth.uid(), updated_at = now()
     WHERE id = v_id
       AND ((_parent_id IS NULL AND parent_id IS NULL) OR parent_id = _parent_id);
  END LOOP;
  RETURN v_idx;
END $$;

CREATE OR REPLACE FUNCTION public.assign_tool_to_category(
  _tool_id UUID, _category_id UUID, _is_primary BOOLEAN DEFAULT false
)
RETURNS public.category_assignments
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_row public.category_assignments;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')) THEN
    RAISE EXCEPTION 'Not authorized to assign categories';
  END IF;
  IF _is_primary THEN
    UPDATE public.category_assignments
       SET is_primary = false
     WHERE entity_type = 'tool' AND entity_id = _tool_id AND is_primary = true;
  END IF;
  INSERT INTO public.category_assignments (
    category_id, entity_type, entity_id, is_primary, created_by
  )
  VALUES (_category_id, 'tool', _tool_id, _is_primary, auth.uid())
  ON CONFLICT (category_id, entity_type, entity_id)
  DO UPDATE SET is_primary = EXCLUDED.is_primary, updated_at = now()
  RETURNING * INTO v_row;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.get_category_tree(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_category_path(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.move_node(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_siblings(UUID, UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_tool_to_category(UUID, UUID, BOOLEAN) TO authenticated;
