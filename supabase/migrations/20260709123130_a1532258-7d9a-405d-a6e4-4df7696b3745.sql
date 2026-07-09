
-- P21: growth surface | referral + double opt-in newsletter.

-- 1. Referral codes owned by a user.
CREATE TABLE public.referral_codes (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE CHECK (char_length(code) BETWEEN 4 AND 32),
  uses integer NOT NULL DEFAULT 0,
  credits_earned numeric(14,4) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_referral_codes_code ON public.referral_codes (lower(code));

GRANT SELECT, INSERT, UPDATE ON public.referral_codes TO authenticated;
GRANT ALL ON public.referral_codes TO service_role;

ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "referral_codes own read" ON public.referral_codes
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "referral_codes own insert" ON public.referral_codes
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "referral_codes own update" ON public.referral_codes
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_referral_codes_updated_at
  BEFORE UPDATE ON public.referral_codes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. Signups attributed to a referral code.
CREATE TABLE public.referral_signups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  referrer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referee_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  credited boolean NOT NULL DEFAULT false,
  credits_granted numeric(14,4) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_referral_signups_referrer ON public.referral_signups (referrer_id, created_at DESC);

GRANT SELECT ON public.referral_signups TO authenticated;
GRANT ALL ON public.referral_signups TO service_role;

ALTER TABLE public.referral_signups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "referral_signups own read" ON public.referral_signups
  FOR SELECT TO authenticated
  USING (auth.uid() = referrer_id
    OR auth.uid() = referee_id
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role));

-- 3. Redeem a referral code | grants 50 credits to referrer and referee.
CREATE OR REPLACE FUNCTION public.redeem_referral(_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _referrer uuid;
  _actor uuid := auth.uid();
  _grant numeric(14,4) := 50;
  _existing uuid;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT user_id INTO _referrer FROM public.referral_codes
   WHERE lower(code) = lower(_code)
   LIMIT 1;

  IF _referrer IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_code');
  END IF;

  IF _referrer = _actor THEN
    RETURN jsonb_build_object('ok', false, 'error', 'self_referral');
  END IF;

  SELECT id INTO _existing FROM public.referral_signups WHERE referee_id = _actor;
  IF _existing IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_redeemed');
  END IF;

  INSERT INTO public.referral_signups (code, referrer_id, referee_id, credited, credits_granted)
  VALUES (_code, _referrer, _actor, true, _grant);

  -- Credit referrer.
  INSERT INTO public.ai_credits (user_id, balance, lifetime_granted, lifetime_used)
  VALUES (_referrer, _grant, _grant, 0)
  ON CONFLICT (user_id) DO UPDATE
    SET balance = public.ai_credits.balance + _grant,
        lifetime_granted = public.ai_credits.lifetime_granted + _grant,
        updated_at = now();
  INSERT INTO public.ai_credit_ledger (user_id, delta, reason, ref_id)
  VALUES (_referrer, _grant, 'referral_bonus', _referrer);

  -- Credit referee.
  INSERT INTO public.ai_credits (user_id, balance, lifetime_granted, lifetime_used)
  VALUES (_actor, _grant, _grant, 0)
  ON CONFLICT (user_id) DO UPDATE
    SET balance = public.ai_credits.balance + _grant,
        lifetime_granted = public.ai_credits.lifetime_granted + _grant,
        updated_at = now();
  INSERT INTO public.ai_credit_ledger (user_id, delta, reason, ref_id)
  VALUES (_actor, _grant, 'referral_welcome', _referrer);

  UPDATE public.referral_codes
     SET uses = uses + 1,
         credits_earned = credits_earned + _grant,
         updated_at = now()
   WHERE user_id = _referrer;

  RETURN jsonb_build_object('ok', true, 'credits', _grant);
END;
$$;

GRANT EXECUTE ON FUNCTION public.redeem_referral(text) TO authenticated;

-- 4. Newsletter with double opt-in.
CREATE TABLE public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','unsubscribed')),
  confirm_token uuid NOT NULL DEFAULT gen_random_uuid(),
  unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  source text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.newsletter_subscribers TO service_role;
-- No direct table grants for anon/authenticated | subscribers interact via SECURITY DEFINER RPCs only.

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "newsletter admin read" ON public.newsletter_subscribers
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER update_newsletter_subscribers_updated_at
  BEFORE UPDATE ON public.newsletter_subscribers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Subscribe: idempotent | returns { ok, status, confirm_token }.
CREATE OR REPLACE FUNCTION public.subscribe_newsletter(_email text, _source text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _normalized text := lower(trim(_email));
  _existing public.newsletter_subscribers%ROWTYPE;
  _new_token uuid;
BEGIN
  IF _normalized IS NULL OR _normalized = '' OR _normalized NOT LIKE '%@%' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_email');
  END IF;

  SELECT * INTO _existing FROM public.newsletter_subscribers WHERE email = _normalized;

  IF _existing.id IS NOT NULL THEN
    IF _existing.status = 'confirmed' THEN
      RETURN jsonb_build_object('ok', true, 'status', 'confirmed');
    END IF;
    -- Refresh token for a fresh confirmation attempt.
    _new_token := gen_random_uuid();
    UPDATE public.newsletter_subscribers
       SET confirm_token = _new_token,
           status = 'pending',
           updated_at = now()
     WHERE id = _existing.id;
    RETURN jsonb_build_object('ok', true, 'status', 'pending', 'confirm_token', _new_token);
  END IF;

  INSERT INTO public.newsletter_subscribers (email, source)
  VALUES (_normalized, _source)
  RETURNING confirm_token INTO _new_token;

  RETURN jsonb_build_object('ok', true, 'status', 'pending', 'confirm_token', _new_token);
END;
$$;

GRANT EXECUTE ON FUNCTION public.subscribe_newsletter(text, text) TO anon, authenticated;

-- Confirm: flips pending -> confirmed.
CREATE OR REPLACE FUNCTION public.confirm_newsletter(_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _row public.newsletter_subscribers%ROWTYPE;
BEGIN
  SELECT * INTO _row FROM public.newsletter_subscribers WHERE confirm_token = _token;
  IF _row.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_token');
  END IF;
  IF _row.status = 'confirmed' THEN
    RETURN jsonb_build_object('ok', true, 'status', 'confirmed');
  END IF;
  UPDATE public.newsletter_subscribers
     SET status = 'confirmed', confirmed_at = now(), updated_at = now()
   WHERE id = _row.id;
  RETURN jsonb_build_object('ok', true, 'status', 'confirmed');
END;
$$;

GRANT EXECUTE ON FUNCTION public.confirm_newsletter(uuid) TO anon, authenticated;

-- Unsubscribe via token (from footer of every email).
CREATE OR REPLACE FUNCTION public.unsubscribe_newsletter(_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _row public.newsletter_subscribers%ROWTYPE;
BEGIN
  SELECT * INTO _row FROM public.newsletter_subscribers WHERE unsubscribe_token = _token;
  IF _row.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_token');
  END IF;
  UPDATE public.newsletter_subscribers
     SET status = 'unsubscribed', unsubscribed_at = now(), updated_at = now()
   WHERE id = _row.id;
  RETURN jsonb_build_object('ok', true, 'status', 'unsubscribed');
END;
$$;

GRANT EXECUTE ON FUNCTION public.unsubscribe_newsletter(uuid) TO anon, authenticated;
