-- Limite ce qu'un compte peut écrire. Le jeu envoie une partie toutes les 5 minutes, et au plus une toutes les 5 secondes quand le pilote
-- déménage sans arrêt : 60 écritures d'avance, puis une de plus toutes les 5 secondes. Au-delà, refus : le jeu réessaiera de lui-même.

create table private.pace (
  user_id uuid primary key references auth.users (id) on delete cascade,
  /* écritures encore permises, à l'heure `at` */
  room    double precision not null,
  at      timestamptz not null
);
alter table private.pace enable row level security;
revoke all on private.pace from public, anon, authenticated;

/* Compte une écriture. Un refus annule tout, y compris ce décompte : insister ne prolonge pas l'attente. */
create function private.spend(p_user uuid) returns void
language plpgsql set search_path = '' as $$
declare n double precision;
begin
  insert into private.pace as p (user_id, room, at) values (p_user, 59, now())
    on conflict (user_id) do update set room = least(60, p.room + greatest(0, extract(epoch from now() - p.at)) / 5) - 1, at = now()
    returning room into n;
  -- PT429 : l'API répond « trop de demandes »
  if n < 0 then raise exception 'slow down' using errcode = 'PT429'; end if;
exception when foreign_key_violation then
  -- compte supprimé : la suite le dira elle-même
  null;
end $$;
revoke execute on function private.spend(uuid) from public, anon, authenticated;

/* Comme avant, plus la limite. */
create or replace function private.put(p_save text, p_base bigint, p_device text, p_stamp uuid, p_replace boolean) returns jsonb
language plpgsql set search_path = '' as $$
declare
  me uuid := private.me();
  no text := private.refusal(p_save);
  old private.saves;
begin
  if p_stamp is null then no := 'invalid'; end if;
  -- deux écritures du même compte passent l'une après l'autre, même quand il n'a encore aucune partie
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  perform private.spend(me);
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

create or replace function public.shelve_save(p_save text, p_device text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  perform private.spend(me);
  -- une horloge fausse n'empêche pas de mettre une partie à l'abri
  if private.refusal(p_save) = 'invalid' then return false; end if;
  perform private.shelve(me, p_save, p_device, now());
  return true;
end $$;
