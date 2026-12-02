-- ============================================================================
-- AGE OF CONFLICTS — Schéma PostgreSQL / Supabase (100% Gratuit - Free Tier)
-- Exécutez ce script une seule fois dans Supabase -> SQL Editor -> Run
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. TABLES PRINCIPALES
-- ----------------------------------------------------------------------------

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  pin_hash text not null,
  country_name text not null,
  color text not null default '#3b82f6',
  flag_emoji text not null default '🦅',
  energy numeric(12,2) not null default 140,
  food numeric(12,2) not null default 160,
  materials numeric(12,2) not null default 140,
  gold numeric(12,2) not null default 220,
  alliance_id text,
  last_tick_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.territories (
  id text primary key,
  name text not null,
  region text not null,
  owner_id uuid references public.players(id) on delete set null,
  troops integer not null default 20 check (troops >= 0),
  energy_yield integer not null default 10,
  food_yield integer not null default 10,
  materials_yield integer not null default 10,
  gold_yield integer not null default 10,
  power_plant_lvl integer not null default 0 check (power_plant_lvl between 0 and 5),
  farm_lvl integer not null default 0 check (farm_lvl between 0 and 5),
  factory_lvl integer not null default 0 check (factory_lvl between 0 and 5),
  fort_lvl integer not null default 0 check (fort_lvl between 0 and 5),
  barracks_lvl integer not null default 0 check (barracks_lvl between 0 and 5),
  updated_at timestamptz not null default now()
);

create table if not exists public.territory_borders (
  a text not null references public.territories(id) on delete cascade,
  b text not null references public.territories(id) on delete cascade,
  primary key (a, b)
);

create table if not exists public.diplomacy (
  id text primary key, -- format canonique: least(p1,p2) || ':' || greatest(p1,p2)
  player_a uuid not null references public.players(id) on delete cascade,
  player_b uuid not null references public.players(id) on delete cascade,
  status text not null default 'peace' check (status in ('peace', 'war', 'alliance', 'pending_alliance', 'pending_peace')),
  proposed_by uuid references public.players(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  channel text not null, -- 'general', 'alliance:<alliance_id>', 'dm:<min_uuid>:<max_uuid>'
  sender_id uuid references public.players(id) on delete set null,
  sender_name text not null,
  country_name text not null default '',
  country_color text not null default '#d4a84b',
  content text not null check (char_length(content) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_channel_created on public.messages (channel, created_at desc);

create table if not exists public.war_logs (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in ('join', 'war_declared', 'battle', 'conquest', 'alliance', 'peace', 'trade')),
  summary text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_war_logs_created on public.war_logs (created_at desc);

-- 2. SEED DES 27 TERRITOIRES & FRONTIÈRES (idempotent)
-- ----------------------------------------------------------------------------

insert into public.territories (id, name, region, troops, energy_yield, food_yield, materials_yield, gold_yield) values
  ('canada',         'Confédération Boréale',   'americas',     20, 10,  8, 16, 10),
  ('greenland',      'Terres Arctiques',        'americas',     18, 14,  5, 12,  9),
  ('usa',            'Union Atlantique',        'americas',     22, 13, 13, 13, 16),
  ('mexico',         'Fédération Centrale',     'americas',     20, 10, 15, 10, 10),
  ('brazil',         'République Amazonienne',  'americas',     20, 11, 18, 12, 11),
  ('andes',          'Pacte des Andes',         'americas',     18,  9, 11, 15, 10),
  ('uk',             'Couronne Maritime',       'europe',       20, 10, 10, 11, 16),
  ('nordic',         'Ligue Nordique',          'europe',       20, 16,  8, 14, 11),
  ('west_europe',    'République d’Occident',   'europe',       22, 11, 13, 12, 15),
  ('central_europe', 'Empire Central',          'europe',       22, 11, 11, 17, 13),
  ('mediterranean',  'Ligue Méditerranéenne',   'europe',       20,  9, 15, 10, 13),
  ('north_africa',   'Union du Maghreb',        'africa',       18, 15,  9, 11, 10),
  ('west_africa',    'Coalition Atlantique Sud','africa',       18, 13, 12, 15, 10),
  ('east_africa',    'Fédération du Rift',      'africa',       18, 10, 16, 11,  9),
  ('south_africa',   'Dominion Austral',        'africa',       20, 10, 10, 14, 16),
  ('anatolia',       'Bastion d’Anatolie',      'middle_east',  20, 11, 12, 14, 12),
  ('egypt',          'Royaume du Nil',          'middle_east',  20, 11, 16, 10, 12),
  ('arabia',         'Émirats du Golfe',        'middle_east',  20, 20,  6, 10, 15),
  ('persia',         'Plateau de Perse',        'middle_east',  20, 17,  9, 13, 11),
  ('russia',         'Fédération de l’Oural',   'asia_pacific', 22, 17,  9, 16, 10),
  ('siberia',        'Territoires de Sibérie',  'asia_pacific', 20, 15,  7, 18,  9),
  ('central_asia',   'Steppes Centrales',       'asia_pacific', 18, 13, 10, 15,  9),
  ('india',          'Union du Gange',          'asia_pacific', 22, 10, 19, 12, 13),
  ('china',          'Dynastie du Dragon',      'asia_pacific', 22, 12, 15, 18, 14),
  ('se_asia',        'Archipel du Sud-Est',     'asia_pacific', 20, 11, 16, 11, 14),
  ('japan',          'Empire du Levant',        'asia_pacific', 20, 11, 10, 14, 18),
  ('australia',      'Fédération Océanienne',   'asia_pacific', 20, 14, 12, 16, 13)
on conflict (id) do nothing;

with raw_edges(a, b) as (
  values
    ('canada','usa'),('canada','greenland'),('canada','siberia'),
    ('greenland','uk'),('greenland','nordic'),
    ('usa','mexico'),('usa','uk'),('usa','west_europe'),('usa','japan'),
    ('mexico','brazil'),('mexico','andes'),
    ('brazil','andes'),('brazil','west_africa'),
    ('uk','west_europe'),('uk','nordic'),
    ('nordic','central_europe'),('nordic','russia'),
    ('west_europe','central_europe'),('west_europe','mediterranean'),('west_europe','north_africa'),
    ('central_europe','mediterranean'),('central_europe','russia'),('central_europe','anatolia'),
    ('mediterranean','anatolia'),('mediterranean','north_africa'),('mediterranean','egypt'),
    ('north_africa','egypt'),('north_africa','west_africa'),
    ('west_africa','egypt'),('west_africa','east_africa'),('west_africa','south_africa'),
    ('east_africa','egypt'),('east_africa','arabia'),('east_africa','south_africa'),('east_africa','india'),
    ('south_africa','australia'),
    ('anatolia','russia'),('anatolia','egypt'),('anatolia','arabia'),('anatolia','persia'),
    ('egypt','arabia'),
    ('arabia','persia'),('arabia','india'),
    ('persia','russia'),('persia','central_asia'),('persia','india'),
    ('russia','central_asia'),('russia','siberia'),
    ('siberia','central_asia'),('siberia','china'),('siberia','japan'),
    ('central_asia','india'),('central_asia','china'),
    ('india','china'),('india','se_asia'),
    ('china','se_asia'),('china','japan'),
    ('se_asia','japan'),('se_asia','australia')
)
insert into public.territory_borders (a, b)
select a, b from raw_edges
union
select b, a from raw_edges
on conflict do nothing;

-- 3. FONCTIONS HELPER & RPC ATOMIQUES
-- ----------------------------------------------------------------------------

create or replace function public.fn_diplomacy_key(p1 uuid, p2 uuid)
returns text language sql immutable as $$
  select case when p1::text < p2::text then p1::text || ':' || p2::text else p2::text || ':' || p1::text end;
$$;

create or replace function public.rpc_sync_resources(p_player_id uuid)
returns public.players
language plpgsql
security definer
as $$
declare
  v_player public.players;
  v_elapsed numeric;
  v_e_rate numeric := 0;
  v_f_rate numeric := 0;
  v_m_rate numeric := 0;
  v_g_rate numeric := 0;
  v_troops integer := 0;
begin
  select * into v_player from public.players where id = p_player_id for update;
  if not found then
    raise exception 'Joueur introuvable.';
  end if;

  v_elapsed := least(1440, greatest(0, extract(epoch from (now() - v_player.last_tick_at)) / 60.0));

  select
    coalesce(sum(energy_yield + power_plant_lvl * 8), 0),
    coalesce(sum(food_yield + farm_lvl * 9), 0),
    coalesce(sum(materials_yield + factory_lvl * 8), 0),
    coalesce(sum(gold_yield + factory_lvl * 6), 0),
    coalesce(sum(troops), 0)
  into v_e_rate, v_f_rate, v_m_rate, v_g_rate, v_troops
  from public.territories
  where owner_id = p_player_id;

  -- Entretien militaire : 0.12 nourriture et 0.08 énergie par troupe / min
  v_f_rate := v_f_rate - (v_troops * 0.12);
  v_e_rate := v_e_rate - (v_troops * 0.08);

  update public.players
  set
    energy = greatest(0, round((energy + v_e_rate * v_elapsed)::numeric, 2)),
    food = greatest(0, round((food + v_f_rate * v_elapsed)::numeric, 2)),
    materials = greatest(0, round((materials + v_m_rate * v_elapsed)::numeric, 2)),
    gold = greatest(0, round((gold + v_g_rate * v_elapsed)::numeric, 2)),
    last_tick_at = now(),
    last_seen_at = now()
  where id = p_player_id
  returning * into v_player;

  return v_player;
end;
$$;

create or replace function public.rpc_claim_country(
  p_username text,
  p_pin text,
  p_territory_id text,
  p_country_name text default null,
  p_color text default '#3b82f6',
  p_flag text default '🦅'
)
returns public.players
language plpgsql
security definer
as $$
declare
  v_clean_name text := trim(p_username);
  v_pin_hash text := encode(digest(coalesce(trim(p_pin), '0000'), 'sha256'), 'hex');
  v_player public.players;
  v_terr public.territories;
begin
  if char_length(v_clean_name) < 2 or char_length(v_clean_name) > 24 then
    raise exception 'Le pseudo doit contenir entre 2 et 24 caractères.';
  end if;

  -- Reconnexion si le pseudo existe déjà
  select * into v_player from public.players where lower(username) = lower(v_clean_name);
  if found then
    if v_player.pin_hash <> v_pin_hash then
      raise exception 'Ce pseudo existe déjà et le code PIN est incorrect.';
    end if;
    return public.rpc_sync_resources(v_player.id);
  end if;

  -- Vérifier le territoire choisi
  select * into v_terr from public.territories where id = p_territory_id for update;
  if not found then
    raise exception 'Territoire invalide.';
  end if;
  if v_terr.owner_id is not null then
    raise exception 'Ce pays est déjà contrôlé par un autre joueur.';
  end if;

  insert into public.players (username, pin_hash, country_name, color, flag_emoji)
  values (
    v_clean_name,
    v_pin_hash,
    coalesce(nullif(trim(p_country_name), ''), v_terr.name),
    coalesce(nullif(trim(p_color), ''), '#3b82f6'),
    coalesce(nullif(trim(p_flag), ''), '🦅')
  )
  returning * into v_player;

  update public.territories
  set owner_id = v_player.id, troops = 45, updated_at = now()
  where id = p_territory_id;

  insert into public.war_logs (event_type, summary)
  values ('join', v_player.flag_emoji || ' ' || v_player.username || ' prend le contrôle de ' || v_player.country_name || ' (' || v_terr.name || ').');

  return v_player;
end;
$$;

create or replace function public.rpc_build(
  p_player_id uuid,
  p_territory_id text,
  p_building text
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_player public.players;
  v_terr public.territories;
  v_cur_lvl integer;
  v_mult numeric;
  v_cost_m numeric;
  v_cost_g numeric;
  v_cost_e numeric;
begin
  v_player := public.rpc_sync_resources(p_player_id);

  select * into v_terr from public.territories where id = p_territory_id for update;
  if not found or v_terr.owner_id <> p_player_id then
    raise exception 'Vous ne contrôlez pas ce territoire.';
  end if;

  if p_building = 'power_plant' then
    v_cur_lvl := v_terr.power_plant_lvl; v_cost_m := 45; v_cost_g := 50; v_cost_e := 0;
  elsif p_building = 'farm' then
    v_cur_lvl := v_terr.farm_lvl; v_cost_m := 35; v_cost_g := 40; v_cost_e := 10;
  elsif p_building = 'factory' then
    v_cur_lvl := v_terr.factory_lvl; v_cost_m := 50; v_cost_g := 60; v_cost_e := 20;
  elsif p_building = 'fort' then
    v_cur_lvl := v_terr.fort_lvl; v_cost_m := 70; v_cost_g := 60; v_cost_e := 15;
  elsif p_building = 'barracks' then
    v_cur_lvl := v_terr.barracks_lvl; v_cost_m := 60; v_cost_g := 75; v_cost_e := 15;
  else
    raise exception 'Type de bâtiment inconnu.';
  end if;

  if v_cur_lvl >= 5 then
    raise exception 'Niveau maximum (5) déjà atteint.';
  end if;

  v_mult := power(1.55, v_cur_lvl);
  v_cost_m := round(v_cost_m * v_mult);
  v_cost_g := round(v_cost_g * v_mult);
  v_cost_e := round(v_cost_e * v_mult);

  if v_player.materials < v_cost_m or v_player.gold < v_cost_g or v_player.energy < v_cost_e then
    raise exception 'Ressources insuffisantes (requis : % matériaux, % or, % énergie).', v_cost_m, v_cost_g, v_cost_e;
  end if;

  update public.players
  set materials = materials - v_cost_m, gold = gold - v_cost_g, energy = energy - v_cost_e
  where id = p_player_id
  returning * into v_player;

  update public.territories
  set
    power_plant_lvl = case when p_building = 'power_plant' then power_plant_lvl + 1 else power_plant_lvl end,
    farm_lvl        = case when p_building = 'farm'        then farm_lvl + 1        else farm_lvl end,
    factory_lvl     = case when p_building = 'factory'     then factory_lvl + 1     else factory_lvl end,
    fort_lvl        = case when p_building = 'fort'        then fort_lvl + 1        else fort_lvl end,
    barracks_lvl    = case when p_building = 'barracks'    then barracks_lvl + 1    else barracks_lvl end,
    updated_at      = now()
  where id = p_territory_id
  returning * into v_terr;

  return jsonb_build_object('player', to_jsonb(v_player), 'territory', to_jsonb(v_terr));
end;
$$;

create or replace function public.rpc_recruit(
  p_player_id uuid,
  p_territory_id text,
  p_amount integer
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_player public.players;
  v_terr public.territories;
  v_discount numeric;
  v_cost_g numeric;
  v_cost_f numeric;
  v_cost_m numeric;
begin
  if p_amount < 1 or p_amount > 500 then
    raise exception 'Quantité invalide (1 à 500 troupes).';
  end if;

  v_player := public.rpc_sync_resources(p_player_id);

  select * into v_terr from public.territories where id = p_territory_id for update;
  if not found or v_terr.owner_id <> p_player_id then
    raise exception 'Vous ne contrôlez pas ce territoire.';
  end if;

  v_discount := greatest(0.5, 1.0 - (v_terr.barracks_lvl * 0.10));
  v_cost_g := ceil(p_amount * 4 * v_discount);
  v_cost_f := ceil(p_amount * 3 * v_discount);
  v_cost_m := ceil(p_amount * 2 * v_discount);

  if v_player.gold < v_cost_g or v_player.food < v_cost_f or v_player.materials < v_cost_m then
    raise exception 'Ressources insuffisantes (requis : % or, % nourriture, % matériaux).', v_cost_g, v_cost_f, v_cost_m;
  end if;

  update public.players
  set gold = gold - v_cost_g, food = food - v_cost_f, materials = materials - v_cost_m
  where id = p_player_id
  returning * into v_player;

  update public.territories
  set troops = troops + p_amount, updated_at = now()
  where id = p_territory_id
  returning * into v_terr;

  return jsonb_build_object('player', to_jsonb(v_player), 'territory', to_jsonb(v_terr));
end;
$$;

create or replace function public.rpc_move_troops(
  p_player_id uuid,
  p_from_id text,
  p_to_id text,
  p_amount integer
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_from public.territories;
  v_to public.territories;
begin
  if p_amount < 1 then
    raise exception 'Nombre de troupes invalide.';
  end if;

  if not exists (select 1 from public.territory_borders where a = p_from_id and b = p_to_id) then
    raise exception 'Ces deux territoires ne sont pas adjacents.';
  end if;

  select * into v_from from public.territories where id = p_from_id for update;
  select * into v_to from public.territories where id = p_to_id for update;

  if v_from.owner_id <> p_player_id or v_to.owner_id <> p_player_id then
    raise exception 'Vous devez contrôler les deux territoires.';
  end if;

  if v_from.troops - p_amount < 1 then
    raise exception 'Vous devez laisser au moins 1 troupe en garnison.';
  end if;

  update public.territories set troops = troops - p_amount, updated_at = now() where id = p_from_id returning * into v_from;
  update public.territories set troops = troops + p_amount, updated_at = now() where id = p_to_id returning * into v_to;

  return jsonb_build_object('from', to_jsonb(v_from), 'to', to_jsonb(v_to));
end;
$$;

create or replace function public.rpc_attack(
  p_player_id uuid,
  p_from_id text,
  p_to_id text,
  p_amount integer
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_attacker public.players;
  v_defender public.players;
  v_from public.territories;
  v_to public.territories;
  v_dip public.diplomacy;
  v_energy_cost numeric;
  v_atk_power numeric;
  v_def_power numeric;
  v_won boolean;
  v_atk_losses integer;
  v_def_losses integer;
  v_survivors integer;
begin
  if p_amount < 1 then
    raise exception 'Nombre de troupes invalide.';
  end if;

  if not exists (select 1 from public.territory_borders where a = p_from_id and b = p_to_id) then
    raise exception 'Impossible d’attaquer : les territoires ne sont pas adjacents.';
  end if;

  v_attacker := public.rpc_sync_resources(p_player_id);

  select * into v_from from public.territories where id = p_from_id for update;
  select * into v_to from public.territories where id = p_to_id for update;

  if v_from.owner_id <> p_player_id then
    raise exception 'Vous ne contrôlez pas le territoire de départ.';
  end if;
  if v_to.owner_id = p_player_id then
    raise exception 'Ce territoire vous appartient déjà.';
  end if;
  if v_from.troops - p_amount < 1 then
    raise exception 'Vous devez laisser au moins 1 troupe en garnison.';
  end if;

  -- Si la cible appartient à un autre joueur humain, la guerre doit être déclarée
  if v_to.owner_id is not null then
    select * into v_defender from public.players where id = v_to.owner_id;
    select * into v_dip from public.diplomacy where id = public.fn_diplomacy_key(p_player_id, v_to.owner_id);
    if not found or v_dip.status <> 'war' then
      raise exception 'Vous devez d’abord déclarer la guerre à % avant d’attaquer ses territoires.', v_defender.country_name;
    end if;
  end if;

  v_energy_cost := ceil(p_amount * 1.2);
  if v_attacker.energy < v_energy_cost then
    raise exception 'Énergie insuffisante pour lancer l’offensive (% énergie requise).', v_energy_cost;
  end if;

  -- Déduction de l'énergie et des troupes engagées
  update public.players set energy = energy - v_energy_cost where id = p_player_id returning * into v_attacker;
  update public.territories set troops = troops - p_amount, updated_at = now() where id = p_from_id;

  -- Calcul du combat
  v_atk_power := p_amount * (case when v_attacker.food > 0 then 1.0 else 0.75 end) * (0.92 + random() * 0.16);
  v_def_power := greatest(1, v_to.troops) * (1.0 + v_to.fort_lvl * 0.25) * (0.92 + random() * 0.16);

  if v_atk_power > v_def_power then
    v_won := true;
    v_def_losses := v_to.troops;
    v_atk_losses := least(p_amount - 1, greatest(1, round(p_amount * (v_def_power / greatest(1, v_atk_power)) * 0.75)));
    v_survivors := greatest(1, p_amount - v_atk_losses);

    update public.territories
    set owner_id = p_player_id, troops = v_survivors, fort_lvl = greatest(0, fort_lvl - 1), updated_at = now()
    where id = p_to_id
    returning * into v_to;

    insert into public.war_logs (event_type, summary)
    values (
      'conquest',
      '⚔️ ' || v_attacker.flag_emoji || ' ' || v_attacker.country_name || ' a conquis ' || v_to.name ||
      case when v_defender.id is not null then ' (pris à ' || v_defender.country_name || ')' else ' (territoire neutre)' end ||
      ' — Pertes : ' || v_atk_losses || ' vs ' || v_def_losses || '.'
    );
  else
    v_won := false;
    v_atk_losses := p_amount;
    v_def_losses := least(greatest(0, v_to.troops - 1), round(v_to.troops * (v_atk_power / greatest(1, v_def_power)) * 0.7));
    v_survivors := greatest(1, v_to.troops - v_def_losses);

    update public.territories
    set troops = v_survivors, updated_at = now()
    where id = p_to_id
    returning * into v_to;

    insert into public.war_logs (event_type, summary)
    values (
      'battle',
      '🛡️ Assaut repoussé sur ' || v_to.name || ' ! ' || v_attacker.country_name || ' perd ' || v_atk_losses ||
      ' troupes (défenseurs perdus : ' || v_def_losses || ').'
    );
  end if;

  return jsonb_build_object(
    'won', v_won,
    'attacker_losses', v_atk_losses,
    'defender_losses', v_def_losses,
    'remaining_troops', v_survivors,
    'territory', to_jsonb(v_to),
    'player', to_jsonb(v_attacker)
  );
end;
$$;

create or replace function public.rpc_diplomacy(
  p_player_id uuid,
  p_target_id uuid,
  p_action text
)
returns public.diplomacy
language plpgsql
security definer
as $$
declare
  v_key text := public.fn_diplomacy_key(p_player_id, p_target_id);
  v_p1 public.players;
  v_p2 public.players;
  v_dip public.diplomacy;
  v_alliance_code text;
begin
  if p_player_id = p_target_id then
    raise exception 'Action diplomatique impossible envers soi-même.';
  end if;

  select * into v_p1 from public.players where id = p_player_id;
  select * into v_p2 from public.players where id = p_target_id;
  if v_p1.id is null or v_p2.id is null then
    raise exception 'Joueur introuvable.';
  end if;

  if p_action = 'declare_war' then
    insert into public.diplomacy (id, player_a, player_b, status, proposed_by, updated_at)
    values (v_key, least(p_player_id, p_target_id), greatest(p_player_id, p_target_id), 'war', p_player_id, now())
    on conflict (id) do update set status = 'war', proposed_by = p_player_id, updated_at = now()
    returning * into v_dip;

    -- Si les deux étaient dans la même alliance, on détache l'initiateur
    if v_p1.alliance_id is not null and v_p1.alliance_id = v_p2.alliance_id then
      update public.players set alliance_id = null where id = p_player_id;
    end if;

    insert into public.war_logs (event_type, summary)
    values ('war_declared', '🔥 ' || v_p1.flag_emoji || ' ' || v_p1.country_name || ' déclare la GUERRE à ' || v_p2.flag_emoji || ' ' || v_p2.country_name || ' !');

  elsif p_action = 'propose_alliance' then
    insert into public.diplomacy (id, player_a, player_b, status, proposed_by, updated_at)
    values (v_key, least(p_player_id, p_target_id), greatest(p_player_id, p_target_id), 'pending_alliance', p_player_id, now())
    on conflict (id) do update set status = 'pending_alliance', proposed_by = p_player_id, updated_at = now()
    returning * into v_dip;

  elsif p_action = 'accept_alliance' then
    v_alliance_code := coalesce(v_p1.alliance_id, v_p2.alliance_id, 'ally_' || left(v_key, 12));
    update public.players set alliance_id = v_alliance_code where id in (p_player_id, p_target_id);

    insert into public.diplomacy (id, player_a, player_b, status, proposed_by, updated_at)
    values (v_key, least(p_player_id, p_target_id), greatest(p_player_id, p_target_id), 'alliance', p_player_id, now())
    on conflict (id) do update set status = 'alliance', proposed_by = p_player_id, updated_at = now()
    returning * into v_dip;

    insert into public.war_logs (event_type, summary)
    values ('alliance', '🤝 ' || v_p1.flag_emoji || ' ' || v_p1.country_name || ' et ' || v_p2.flag_emoji || ' ' || v_p2.country_name || ' signent une ALLIANCE !');

  elsif p_action = 'propose_peace' then
    insert into public.diplomacy (id, player_a, player_b, status, proposed_by, updated_at)
    values (v_key, least(p_player_id, p_target_id), greatest(p_player_id, p_target_id), 'pending_peace', p_player_id, now())
    on conflict (id) do update set status = 'pending_peace', proposed_by = p_player_id, updated_at = now()
    returning * into v_dip;

  elsif p_action = 'accept_peace' or p_action = 'break_alliance' then
    insert into public.diplomacy (id, player_a, player_b, status, proposed_by, updated_at)
    values (v_key, least(p_player_id, p_target_id), greatest(p_player_id, p_target_id), 'peace', p_player_id, now())
    on conflict (id) do update set status = 'peace', proposed_by = p_player_id, updated_at = now()
    returning * into v_dip;

    if p_action = 'break_alliance' and v_p1.alliance_id is not null and v_p1.alliance_id = v_p2.alliance_id then
      update public.players set alliance_id = null where id = p_player_id;
    end if;

    insert into public.war_logs (event_type, summary)
    values ('peace', '🕊️ Paix / fin d’alliance entre ' || v_p1.country_name || ' et ' || v_p2.country_name || '.');
  else
    raise exception 'Action diplomatique inconnue.';
  end if;

  return v_dip;
end;
$$;

create or replace function public.rpc_send_trade(
  p_player_id uuid,
  p_target_id uuid,
  p_resource text,
  p_amount integer
)
returns public.players
language plpgsql
security definer
as $$
declare
  v_sender public.players;
  v_target public.players;
begin
  if p_amount < 1 or p_amount > 100000 then
    raise exception 'Montant invalide.';
  end if;
  if p_player_id = p_target_id then
    raise exception 'Impossible d’envoyer des ressources à soi-même.';
  end if;

  v_sender := public.rpc_sync_resources(p_player_id);
  select * into v_target from public.players where id = p_target_id for update;
  if not found then
    raise exception 'Destinataire introuvable.';
  end if;

  if p_resource = 'energy' then
    if v_sender.energy < p_amount then raise exception 'Énergie insuffisante.'; end if;
    update public.players set energy = energy - p_amount where id = p_player_id returning * into v_sender;
    update public.players set energy = energy + p_amount where id = p_target_id;
  elsif p_resource = 'food' then
    if v_sender.food < p_amount then raise exception 'Nourriture insuffisante.'; end if;
    update public.players set food = food - p_amount where id = p_player_id returning * into v_sender;
    update public.players set food = food + p_amount where id = p_target_id;
  elsif p_resource = 'materials' then
    if v_sender.materials < p_amount then raise exception 'Matériaux insuffisants.'; end if;
    update public.players set materials = materials - p_amount where id = p_player_id returning * into v_sender;
    update public.players set materials = materials + p_amount where id = p_target_id;
  elsif p_resource = 'gold' then
    if v_sender.gold < p_amount then raise exception 'Or insuffisant.'; end if;
    update public.players set gold = gold - p_amount where id = p_player_id returning * into v_sender;
    update public.players set gold = gold + p_amount where id = p_target_id;
  else
    raise exception 'Ressource inconnue.';
  end if;

  insert into public.war_logs (event_type, summary)
  values ('trade', '📦 ' || v_sender.country_name || ' a envoyé ' || p_amount || ' ' || p_resource || ' à ' || v_target.country_name || '.');

  return v_sender;
end;
$$;

-- 4. SÉCURITÉ RLS & REALTIME
-- ----------------------------------------------------------------------------

alter table public.players enable row level security;
alter table public.territories enable row level security;
alter table public.territory_borders enable row level security;
alter table public.diplomacy enable row level security;
alter table public.messages enable row level security;
alter table public.war_logs enable row level security;

-- Lecture publique de l'état du monde (mutations via RPC SECURITY DEFINER uniquement)
drop policy if exists "read_players" on public.players;
create policy "read_players" on public.players for select using (true);

drop policy if exists "read_territories" on public.territories;
create policy "read_territories" on public.territories for select using (true);

drop policy if exists "read_borders" on public.territory_borders;
create policy "read_borders" on public.territory_borders for select using (true);

drop policy if exists "read_diplomacy" on public.diplomacy;
create policy "read_diplomacy" on public.diplomacy for select using (true);

drop policy if exists "read_war_logs" on public.war_logs;
create policy "read_war_logs" on public.war_logs for select using (true);

-- Chat : lecture et envoi ouverts aux joueurs connectés
drop policy if exists "read_messages" on public.messages;
create policy "read_messages" on public.messages for select using (true);

drop policy if exists "insert_messages" on public.messages;
create policy "insert_messages" on public.messages for insert with check (true);

-- Activation de Supabase Realtime sur les tables temps réel
do $$
declare
  tbl text;
begin
  foreach tbl in array array['players', 'territories', 'diplomacy', 'messages', 'war_logs'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
