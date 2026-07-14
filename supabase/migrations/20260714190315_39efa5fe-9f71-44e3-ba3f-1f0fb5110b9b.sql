
-- Wave 20: Notification triggers for tool ratings, listing reviews, and listing installs.

create or replace function public.notify_tool_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _owner uuid;
  _slug text;
  _name text;
begin
  select coalesce(t.author_id, t.developer_id), t.slug, t.name
    into _owner, _slug, _name
  from public.tools t
  where t.id = NEW.tool_id;

  if _owner is null or _owner = NEW.user_id then
    return NEW;
  end if;

  insert into public.notifications (user_id, type, title, body, link, payload)
  values (
    _owner,
    'tool_rating',
    'New review on ' || coalesce(_name, 'your tool'),
    coalesce(nullif(NEW.review, ''), 'Rated ' || NEW.rating || ' stars'),
    '/tools/' || _slug,
    jsonb_build_object('tool_id', NEW.tool_id, 'rating_id', NEW.id, 'rating', NEW.rating)
  );

  return NEW;
end;
$$;

drop trigger if exists trg_notify_tool_rating on public.tool_ratings;
create trigger trg_notify_tool_rating
  after insert on public.tool_ratings
  for each row execute function public.notify_tool_rating();

create or replace function public.notify_listing_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _owner uuid;
  _slug text;
  _name text;
begin
  select l.developer_id, l.slug, l.name
    into _owner, _slug, _name
  from public.marketplace_listings l
  where l.id = NEW.listing_id;

  if _owner is null or _owner = NEW.user_id then
    return NEW;
  end if;

  insert into public.notifications (user_id, type, title, body, link, payload)
  values (
    _owner,
    'listing_review',
    'New review on ' || coalesce(_name, 'your listing'),
    coalesce(nullif(NEW.review, ''), 'Rated ' || NEW.rating || ' stars'),
    '/marketplace/' || _slug,
    jsonb_build_object('listing_id', NEW.listing_id, 'review_id', NEW.id, 'rating', NEW.rating)
  );

  return NEW;
end;
$$;

drop trigger if exists trg_notify_listing_review on public.listing_reviews;
create trigger trg_notify_listing_review
  after insert on public.listing_reviews
  for each row execute function public.notify_listing_review();

create or replace function public.notify_listing_install()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _owner uuid;
  _slug text;
  _name text;
begin
  select l.developer_id, l.slug, l.name
    into _owner, _slug, _name
  from public.marketplace_listings l
  where l.id = NEW.listing_id;

  if _owner is null or _owner = NEW.installed_by then
    return NEW;
  end if;

  insert into public.notifications (user_id, type, title, body, link, payload)
  values (
    _owner,
    'listing_install',
    'New install of ' || coalesce(_name, 'your listing'),
    'Version ' || coalesce(NEW.version, '-') || ' installed',
    '/marketplace/' || _slug,
    jsonb_build_object('listing_id', NEW.listing_id, 'install_id', NEW.id, 'workspace_id', NEW.workspace_id)
  );

  return NEW;
end;
$$;

drop trigger if exists trg_notify_listing_install on public.listing_installs;
create trigger trg_notify_listing_install
  after insert on public.listing_installs
  for each row execute function public.notify_listing_install();
