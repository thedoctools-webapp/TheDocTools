
CREATE TABLE public.oauth_apps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  homepage_url text,
  logo_url text,
  redirect_uris text[] NOT NULL DEFAULT '{}',
  scopes text[] NOT NULL DEFAULT ARRAY['openid','profile','email'],
  client_id text NOT NULL UNIQUE,
  client_secret_hash text NOT NULL,
  client_secret_prefix text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);

CREATE INDEX oauth_apps_owner_idx ON public.oauth_apps(owner_id);
CREATE INDEX oauth_apps_status_idx ON public.oauth_apps(status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.oauth_apps TO authenticated;
GRANT ALL ON public.oauth_apps TO service_role;

ALTER TABLE public.oauth_apps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view own oauth apps"
  ON public.oauth_apps FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Owners can insert own oauth apps"
  ON public.oauth_apps FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owners can update own oauth apps"
  ON public.oauth_apps FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Owners can delete own oauth apps"
  ON public.oauth_apps FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_oauth_apps_updated_at
  BEFORE UPDATE ON public.oauth_apps
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Register a new OAuth app; returns the plaintext client_secret ONCE.
CREATE OR REPLACE FUNCTION public.create_oauth_app(
  _name text,
  _description text DEFAULT NULL,
  _homepage_url text DEFAULT NULL,
  _redirect_uris text[] DEFAULT '{}',
  _scopes text[] DEFAULT ARRAY['openid','profile','email']
) RETURNS TABLE(id uuid, client_id text, client_secret text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _cid text;
  _csec text;
  _prefix text;
  _new_id uuid;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'auth required';
  END IF;
  IF coalesce(trim(_name), '') = '' THEN
    RAISE EXCEPTION 'name required';
  END IF;
  _cid := 'oa_' || encode(gen_random_bytes(12), 'hex');
  _csec := 'os_' || encode(gen_random_bytes(24), 'hex');
  _prefix := substring(_csec from 1 for 10);

  INSERT INTO public.oauth_apps (owner_id, name, description, homepage_url, redirect_uris, scopes, client_id, client_secret_hash, client_secret_prefix)
  VALUES (_uid, _name, _description, _homepage_url, coalesce(_redirect_uris, '{}'), coalesce(_scopes, ARRAY['openid','profile','email']), _cid, encode(digest(_csec, 'sha256'), 'hex'), _prefix)
  RETURNING oauth_apps.id INTO _new_id;

  RETURN QUERY SELECT _new_id, _cid, _csec;
END;
$$;

REVOKE ALL ON FUNCTION public.create_oauth_app(text, text, text, text[], text[]) FROM public;
GRANT EXECUTE ON FUNCTION public.create_oauth_app(text, text, text, text[], text[]) TO authenticated;

-- Rotate secret; returns new plaintext once.
CREATE OR REPLACE FUNCTION public.rotate_oauth_app_secret(_app_id uuid)
RETURNS TABLE(client_secret text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _csec text;
  _prefix text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.oauth_apps WHERE id = _app_id AND (owner_id = _uid OR public.has_role(_uid, 'admin'))) THEN
    RAISE EXCEPTION 'not found';
  END IF;
  _csec := 'os_' || encode(gen_random_bytes(24), 'hex');
  _prefix := substring(_csec from 1 for 10);
  UPDATE public.oauth_apps
     SET client_secret_hash = encode(digest(_csec, 'sha256'), 'hex'),
         client_secret_prefix = _prefix,
         updated_at = now()
   WHERE id = _app_id;
  RETURN QUERY SELECT _csec;
END;
$$;

REVOKE ALL ON FUNCTION public.rotate_oauth_app_secret(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.rotate_oauth_app_secret(uuid) TO authenticated;
