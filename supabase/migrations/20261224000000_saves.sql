-- Les parties en ligne : une par compte, plus celles qu'un joueur a écartées, gardées 30 jours.
-- Les tables sont dans un schéma que l'API n'expose pas. Le jeu passe uniquement par les fonctions du bas,
-- qui ne regardent que le compte connecté (auth.uid()).

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.saves (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  -- augmente à chaque écriture ; une écriture qui part d'un numéro dépassé est refusée
  rev      bigint not null,
  -- identifiant tiré par l'appareil : la même écriture reçue deux fois ne compte qu'une fois
  stamp    uuid not null,
  -- le texte exact du jeu : sa somme de contrôle ne survivrait pas à un rangement en jsonb
  save     text not null,
  device   text not null,
  saved_at timestamptz not null default now()
);

create table private.shelved (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  save       text not null,
  device     text not null,
  saved_at   timestamptz not null,
  shelved_at timestamptz not null default clock_timestamp()
);
create index shelved_user on private.shelved (user_id, shelved_at desc);
create index shelved_age on private.shelved (shelved_at);

-- ceinture et bretelles : même exposées par erreur, ces tables ne rendraient rien
alter table private.saves enable row level security;
alter table private.shelved enable row level security;
revoke all on private.saves, private.shelved from public, anon, authenticated;

/* Le compte connecté, ou une erreur. */
create function private.me() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return auth.uid();
end $$;

/* Null si la partie est acceptable, sinon la raison du refus. */
create function private.refusal(p_save text) returns text
language plpgsql stable set search_path = '' as $$
declare
  f jsonb;
  latest numeric;
begin
  if p_save is null or octet_length(p_save) > 65536 then return 'invalid'; end if;
  f := p_save::jsonb -> 'data';
  if jsonb_typeof(f -> 'v') is distinct from 'number' or jsonb_typeof(f -> 'state' -> 'airport') is distinct from 'string'
    or jsonb_typeof(f -> 'savedAt') is distinct from 'number' or jsonb_typeof(f -> 'state' -> 'lastSeen') is distinct from 'number' then
    return 'invalid';
  end if;
  latest := greatest((f ->> 'savedAt')::numeric, (f -> 'state' ->> 'lastSeen')::numeric);
  -- horloge avancée de plus d'un jour : l'astuce classique pour gagner du temps
  if latest > (extract(epoch from now()) + 86400) * 1000 then return 'future'; end if;
  return null;
exception when others then
  return 'invalid';
end $$;

/* Range une partie écartée. On garde les dix dernières d'un joueur, et 30 jours au plus pour tout le monde. */
create function private.shelve(p_user uuid, p_save text, p_device text, p_saved_at timestamptz) returns void
language plpgsql set search_path = '' as $$
begin
  insert into private.shelved (user_id, save, device, saved_at) values (p_user, p_save, left(coalesce(p_device, ''), 40), p_saved_at);
  delete from private.shelved where user_id = p_user and id not in
    (select s.id from private.shelved s where s.user_id = p_user order by s.shelved_at desc limit 10);
  delete from private.shelved where shelved_at < now() - interval '30 days';
end $$;

/* `p_replace` : la partie du compte est rangée parmi les écartées avant d'être remplacée. */
create function private.put(p_save text, p_base bigint, p_device text, p_stamp uuid, p_replace boolean) returns jsonb
language plpgsql set search_path = '' as $$
declare
  me uuid := private.me();
  no text := private.refusal(p_save);
  old private.saves;
begin
  if p_stamp is null then no := 'invalid'; end if;
  -- deux écritures du même compte passent l'une après l'autre, même quand il n'a encore aucune partie
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  select * into old from private.saves where user_id = me;
  if old.stamp = p_stamp then return jsonb_build_object('ok', true, 'rev', old.rev); end if;
  if no is not null then return jsonb_build_object('ok', false, 'why', no); end if;
  if coalesce(old.rev, 0) is distinct from coalesce(p_base, 0) then
    return jsonb_build_object('ok', false, 'why', 'behind', 'rev', coalesce(old.rev, 0));
  end if;
  if p_replace and old.rev is not null then perform private.shelve(me, old.save, old.device, old.saved_at); end if;
  insert into private.saves (user_id, rev, stamp, save, device, saved_at)
    values (me, 1, p_stamp, p_save, left(coalesce(p_device, ''), 40), now())
    on conflict (user_id) do update set rev = private.saves.rev + 1, stamp = excluded.stamp, save = excluded.save, device = excluded.device, saved_at = excluded.saved_at;
  return jsonb_build_object('ok', true, 'rev', coalesce(old.rev, 0) + 1);
exception when foreign_key_violation then
  -- compte supprimé depuis un autre appareil : la connexion de celui-ci vit encore un moment
  return jsonb_build_object('ok', false, 'why', 'gone');
end $$;

-- Ce que le jeu peut appeler ------------------------------------------------------------------

create function public.read_save() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('rev', rev, 'save', save, 'device', device, 'at', floor(extract(epoch from saved_at) * 1000))
  from private.saves where user_id = private.me()
$$;

create function public.write_save(p_save text, p_base bigint, p_device text, p_stamp uuid) returns jsonb
language sql security definer set search_path = '' as $$ select private.put(p_save, p_base, p_device, p_stamp, false) $$;

create function public.replace_save(p_save text, p_base bigint, p_device text, p_stamp uuid) returns jsonb
language sql security definer set search_path = '' as $$ select private.put(p_save, p_base, p_device, p_stamp, true) $$;

/* Range une partie de l'appareil, quand le joueur garde celle du compte. */
create function public.shelve_save(p_save text, p_device text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  -- une horloge fausse n'empêche pas de mettre une partie à l'abri
  if private.refusal(p_save) = 'invalid' then return false; end if;
  perform private.shelve(me, p_save, p_device, now());
  return true;
end $$;

create function public.shelved_saves() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'save', save, 'device', device, 'at', floor(extract(epoch from shelved_at) * 1000)) order by shelved_at desc), '[]')
  from private.shelved where user_id = private.me() and shelved_at >= now() - interval '30 days'
$$;

/* Efface le compte et tout ce qui en dépend : partie, parties écartées, adresse. */
create function public.delete_account() returns void
language sql security definer set search_path = '' as $$ delete from auth.users where id = private.me() $$;

-- Supabase ouvre d'office les nouvelles fonctions à tout le monde : on referme, puis on ouvre aux joueurs connectés.
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.read_save(), public.write_save(text, bigint, text, uuid), public.replace_save(text, bigint, text, uuid),
  public.shelve_save(text, text), public.shelved_saves(), public.delete_account() from public, anon;
grant execute on function public.read_save(), public.write_save(text, bigint, text, uuid), public.replace_save(text, bigint, text, uuid),
  public.shelve_save(text, text), public.shelved_saves(), public.delete_account() to authenticated;
