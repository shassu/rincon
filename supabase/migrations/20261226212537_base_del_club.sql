-- Función 1 del PRD: la base del club.
-- Todas las tablas guardan a qué club pertenece cada dato y nada se borra en cascada.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create type public.deporte as enum ('padel', 'futbol5');
create type public.rol_personal as enum ('dueno', 'encargado');
create type public.posicion as enum ('drive', 'reves');

-- ---------------------------------------------------------------- tablas

create table public.clubes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre text not null check (length(trim(nombre)) between 1 and 80),
  ciudad text not null default '',
  direccion text not null default '',
  telefono text not null default '',
  zona_horaria text not null default 'America/Argentina/Buenos_Aires',
  color_principal text not null default '#0B0D10' check (color_principal ~ '^#[0-9A-Fa-f]{6}$'),
  color_acento text not null default '#D8F23C' check (color_acento ~ '^#[0-9A-Fa-f]{6}$'),
  -- Cada cuántos minutos puede empezar un turno.
  intervalo_inicio_min smallint not null default 30 check (intervalo_inicio_min in (15, 30, 60)),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- Dueños y encargados. Mientras user_id es null, es una invitación pendiente:
-- se activa cuando esa persona entra con el mismo correo, ya confirmado.
create table public.personal (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id),
  user_id uuid references auth.users (id) on delete set null,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+$' and email = lower(email)),
  nombre text not null check (length(trim(nombre)) between 1 and 80),
  rol public.rol_personal not null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (club_id, email),
  unique (club_id, user_id)
);
create index personal_user_id_idx on public.personal (user_id);

create table public.canchas (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id),
  nombre text not null check (length(trim(nombre)) between 1 and 40),
  deporte public.deporte not null,
  techada boolean not null default false,
  activa boolean not null default true,
  orden smallint not null default 0,
  foto_path text check (foto_path like club_id::text || '/%'),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (club_id, nombre),
  unique (club_id, id, deporte)
);

-- Una fila por día (0 = domingo, igual que extract(dow)). Los minutos se cuentan
-- desde las 00:00; 1440 son las 24:00.
create table public.horarios (
  club_id uuid not null references public.clubes (id),
  dia smallint not null check (dia between 0 and 6),
  abierto boolean not null default true,
  abre_min smallint not null check (abre_min between 0 and 1439),
  cierra_min smallint not null check (cierra_min between 1 and 1440),
  actualizado_en timestamptz not null default now(),
  primary key (club_id, dia),
  check (cierra_min > abre_min)
);

-- Precio y seña por deporte y duración. Una tarifa puede valer solo para una cancha,
-- para ciertos días o para una franja; public.cotizar decide cuál se aplica.
create table public.tarifas (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id),
  deporte public.deporte not null,
  duracion_min smallint not null check (duracion_min between 30 and 240 and duracion_min % 30 = 0),
  precio integer not null check (precio between 1 and 100000000),
  sena_pct smallint not null check (sena_pct between 0 and 100),
  cancha_id uuid,
  dias smallint[] not null default '{0,1,2,3,4,5,6}'
    check (cardinality(dias) between 1 and 7 and dias <@ '{0,1,2,3,4,5,6}'::smallint[]),
  desde_min smallint not null default 0 check (desde_min between 0 and 1439),
  hasta_min smallint not null default 1440 check (hasta_min between 1 and 1440),
  especial boolean not null generated always as (
    not (dias @> '{0,1,2,3,4,5,6}'::smallint[] and desde_min = 0 and hasta_min = 1440)
  ) stored,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  check (hasta_min > desde_min),
  foreign key (club_id, cancha_id, deporte) references public.canchas (club_id, id, deporte)
);
create index tarifas_club_idx on public.tarifas (club_id, deporte, duracion_min);
create index tarifas_cancha_idx on public.tarifas (club_id, cancha_id, deporte);

create table public.socios (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id),
  user_id uuid references auth.users (id) on delete set null,
  nombre text not null check (length(trim(nombre)) between 1 and 60),
  apellido text not null check (length(trim(apellido)) between 1 and 60),
  -- Formato internacional, el que necesita WhatsApp: +5493489123456
  telefono text not null check (telefono ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (email ~ '^[^@\s]+@[^@\s]+$' and email = lower(email)),
  -- 8 = 8va (la más baja) ... 1 = 1ra. Null: sin categoría asignada.
  categoria smallint check (categoria between 1 and 8),
  posicion public.posicion,
  foto_path text check (foto_path like club_id::text || '/' || id::text || '/%'),
  activo boolean not null default true,
  busqueda text not null generated always as (
    translate(lower(nombre || ' ' || apellido || ' ' || telefono || ' ' || coalesce(email, '')),
      'áéíóúüñ', 'aeiouun')
  ) stored,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint socios_telefono_unico unique (club_id, telefono),
  constraint socios_email_unico unique (club_id, email),
  constraint socios_cuenta_unica unique (club_id, user_id)
);
create index socios_user_id_idx on public.socios (user_id);
create index socios_listado_idx on public.socios (club_id, apellido, nombre);

-- ---------------------------------------------------------------- quién es quién

-- Security definer para que las políticas de personal no se llamen a sí mismas.
create function private.clubes_donde_trabajo() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select club_id from public.personal where user_id = (select auth.uid())
$$;

create function private.clubes_donde_soy_dueno() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select club_id from public.personal where user_id = (select auth.uid()) and rol = 'dueno'
$$;

create function private.correo_confirmado() returns text
language sql stable security definer set search_path = '' as $$
  select lower(email) from auth.users
  where id = (select auth.uid()) and email_confirmed_at is not null
$$;

-- ---------------------------------------------------------------- triggers

create function private.marcar_actualizado() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end $$;

create trigger actualizado before update on public.clubes for each row execute function private.marcar_actualizado();
create trigger actualizado before update on public.personal for each row execute function private.marcar_actualizado();
create trigger actualizado before update on public.canchas for each row execute function private.marcar_actualizado();
create trigger actualizado before update on public.horarios for each row execute function private.marcar_actualizado();
create trigger actualizado before update on public.tarifas for each row execute function private.marcar_actualizado();
create trigger actualizado before update on public.socios for each row execute function private.marcar_actualizado();

-- El club nunca se queda sin un dueño con cuenta activa.
create function private.cuidar_ultimo_dueno() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.rol = 'dueno' and old.user_id is not null
     and (tg_op = 'DELETE' or new.rol <> 'dueno' or new.user_id is null) then
    perform 1 from public.clubes where id = old.club_id for update;
    if not exists (
      select 1 from public.personal
      where club_id = old.club_id and id <> old.id and rol = 'dueno' and user_id is not null
    ) then
      raise exception 'El club no puede quedarse sin dueño' using errcode = 'P0001', hint = 'ultimo_dueno';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger ultimo_dueno before update or delete on public.personal
  for each row execute function private.cuidar_ultimo_dueno();

-- Dos tarifas del mismo nivel no pueden pisarse: el precio de un turno es uno solo.
create function private.evitar_tarifas_superpuestas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.clubes where id = new.club_id for update;
  if exists (
    select 1 from public.tarifas t
    where t.id <> new.id
      and t.club_id = new.club_id
      and t.deporte = new.deporte
      and t.duracion_min = new.duracion_min
      and t.cancha_id is not distinct from new.cancha_id
      and t.especial = new.especial
      and t.dias && new.dias
      and t.desde_min < new.hasta_min
      and new.desde_min < t.hasta_min
  ) then
    raise exception 'Ya hay un precio para esos días y horarios' using errcode = 'P0001', hint = 'tarifa_superpuesta';
  end if;
  return null;
end $$;

-- After: recién ahí está calculada la columna "especial".
create trigger sin_superponer after insert or update on public.tarifas
  for each row execute function private.evitar_tarifas_superpuestas();

-- ---------------------------------------------------------------- funciones de la app

-- Precio y seña de un turno, siempre calculados acá. Gana la tarifa de la cancha
-- puntual sobre la general, y la de días u horarios especiales sobre la de siempre.
create function public.cotizar(p_cancha uuid, p_inicio timestamptz, p_duracion_min integer)
returns table (tarifa_id uuid, precio integer, sena integer)
language sql stable set search_path = '' as $$
  select t.id, t.precio, round(t.precio * t.sena_pct / 100.0)::integer
  from public.canchas c
  join public.clubes cl on cl.id = c.club_id
  cross join lateral (select p_inicio at time zone cl.zona_horaria as local) i
  join public.tarifas t
    on t.club_id = c.club_id
   and t.deporte = c.deporte
   and t.duracion_min = p_duracion_min
   and (t.cancha_id is null or t.cancha_id = c.id)
   and extract(dow from i.local)::smallint = any (t.dias)
   and extract(hour from i.local) * 60 + extract(minute from i.local) >= t.desde_min
   and extract(hour from i.local) * 60 + extract(minute from i.local) < t.hasta_min
  where c.id = p_cancha
  order by (t.cancha_id is not null) desc, t.especial desc
  limit 1
$$;

-- Une la cuenta que acaba de entrar con su lugar en el equipo o su ficha, por correo.
create function public.vincular_cuenta() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text := private.correo_confirmado();
begin
  if v_uid is null or v_email is null then
    return;
  end if;
  update public.personal p set user_id = v_uid
  where p.user_id is null and p.email = v_email
    and not exists (select 1 from public.personal x where x.club_id = p.club_id and x.user_id = v_uid);
  update public.socios s set user_id = v_uid
  where s.user_id is null and s.email = v_email
    and not exists (select 1 from public.socios x where x.club_id = s.club_id and x.user_id = v_uid);
end $$;

-- El jugador crea o corrige su ficha. No puede tocar categoría, correo ni estado.
create function public.guardar_mi_ficha(
  p_club uuid, p_nombre text, p_apellido text, p_telefono text, p_posicion public.posicion
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text := private.correo_confirmado();
  v_id uuid;
begin
  if v_uid is null or v_email is null then
    raise exception 'Hace falta una cuenta con el correo confirmado' using errcode = '42501';
  end if;
  perform public.vincular_cuenta();
  update public.socios
  set nombre = trim(p_nombre), apellido = trim(p_apellido), telefono = p_telefono, posicion = p_posicion
  where club_id = p_club and user_id = v_uid
  returning id into v_id;
  if v_id is null then
    insert into public.socios (club_id, user_id, email, nombre, apellido, telefono, posicion)
    values (p_club, v_uid, v_email, trim(p_nombre), trim(p_apellido), p_telefono, p_posicion)
    returning id into v_id;
  end if;
  return v_id;
end $$;

create function public.guardar_mi_foto(p_club uuid, p_foto_path text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.socios set foto_path = p_foto_path
  where club_id = p_club and user_id = (select auth.uid());
  if not found then
    raise exception 'No tenés ficha en este club' using errcode = '42501';
  end if;
end $$;

-- ---------------------------------------------------------------- permisos

alter table public.clubes enable row level security;
alter table public.personal enable row level security;
alter table public.canchas enable row level security;
alter table public.horarios enable row level security;
alter table public.tarifas enable row level security;
alter table public.socios enable row level security;

-- Supabase da permisos amplios por defecto: se quitan y se da solo lo que hace falta.
revoke all on public.clubes, public.personal, public.canchas, public.horarios, public.tarifas, public.socios
  from anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.cotizar(uuid, timestamptz, integer), public.vincular_cuenta(),
  public.guardar_mi_ficha(uuid, text, text, text, public.posicion), public.guardar_mi_foto(uuid, text)
  from public, anon, authenticated;

grant execute on function private.clubes_donde_trabajo(), private.clubes_donde_soy_dueno() to authenticated;
grant execute on function public.cotizar(uuid, timestamptz, integer) to anon, authenticated;
grant execute on function public.vincular_cuenta(),
  public.guardar_mi_ficha(uuid, text, text, text, public.posicion),
  public.guardar_mi_foto(uuid, text) to authenticated;

grant select on public.clubes, public.canchas, public.horarios, public.tarifas to anon, authenticated;
grant select on public.personal, public.socios to authenticated;

grant update (nombre, ciudad, direccion, telefono, color_principal, color_acento, intervalo_inicio_min)
  on public.clubes to authenticated;
grant insert (club_id, email, nombre, rol), update (nombre, rol), delete on public.personal to authenticated;
grant insert (club_id, nombre, deporte, techada, activa, orden, foto_path),
  update (nombre, techada, activa, orden, foto_path) on public.canchas to authenticated;
grant insert (club_id, dia, abierto, abre_min, cierra_min),
  update (club_id, dia, abierto, abre_min, cierra_min) on public.horarios to authenticated;
grant insert (club_id, deporte, duracion_min, precio, sena_pct, cancha_id, dias, desde_min, hasta_min),
  update (deporte, duracion_min, precio, sena_pct, cancha_id, dias, desde_min, hasta_min),
  delete on public.tarifas to authenticated;
grant insert (club_id, nombre, apellido, telefono, email, categoria, posicion, activo),
  update (nombre, apellido, telefono, email, categoria, posicion, activo, foto_path)
  on public.socios to authenticated;

-- Lo público del club: hace falta para reservar sin ser del equipo.
create policy "ver clubes" on public.clubes for select to anon, authenticated using (true);
create policy "ver horarios" on public.horarios for select to anon, authenticated using (true);
create policy "ver tarifas" on public.tarifas for select to anon, authenticated using (true);
create policy "ver canchas activas" on public.canchas for select to anon using (activa);
create policy "ver canchas" on public.canchas for select to authenticated
  using (activa or club_id in (select private.clubes_donde_trabajo()));

-- El dueño configura.
create policy "dueño edita club" on public.clubes for update to authenticated
  using (id in (select private.clubes_donde_soy_dueno()))
  with check (id in (select private.clubes_donde_soy_dueno()));
create policy "dueño carga canchas" on public.canchas for insert to authenticated
  with check (club_id in (select private.clubes_donde_soy_dueno()));
create policy "dueño edita canchas" on public.canchas for update to authenticated
  using (club_id in (select private.clubes_donde_soy_dueno()))
  with check (club_id in (select private.clubes_donde_soy_dueno()));
create policy "dueño carga horarios" on public.horarios for insert to authenticated
  with check (club_id in (select private.clubes_donde_soy_dueno()));
create policy "dueño edita horarios" on public.horarios for update to authenticated
  using (club_id in (select private.clubes_donde_soy_dueno()))
  with check (club_id in (select private.clubes_donde_soy_dueno()));
create policy "dueño carga tarifas" on public.tarifas for insert to authenticated
  with check (club_id in (select private.clubes_donde_soy_dueno()));
create policy "dueño edita tarifas" on public.tarifas for update to authenticated
  using (club_id in (select private.clubes_donde_soy_dueno()))
  with check (club_id in (select private.clubes_donde_soy_dueno()));
create policy "dueño borra tarifas" on public.tarifas for delete to authenticated
  using (club_id in (select private.clubes_donde_soy_dueno()));

create policy "equipo ve equipo" on public.personal for select to authenticated
  using (club_id in (select private.clubes_donde_trabajo()));
create policy "dueño invita" on public.personal for insert to authenticated
  with check (club_id in (select private.clubes_donde_soy_dueno()));
create policy "dueño edita equipo" on public.personal for update to authenticated
  using (club_id in (select private.clubes_donde_soy_dueno()))
  with check (club_id in (select private.clubes_donde_soy_dueno()));
create policy "dueño saca del equipo" on public.personal for delete to authenticated
  using (club_id in (select private.clubes_donde_soy_dueno()));

-- El equipo maneja los socios de su club; cada jugador ve solo su ficha y la
-- cambia con guardar_mi_ficha. Nadie borra fichas: se desactivan.
create policy "ver socios" on public.socios for select to authenticated
  using (user_id = (select auth.uid()) or club_id in (select private.clubes_donde_trabajo()));
create policy "equipo carga socios" on public.socios for insert to authenticated
  with check (club_id in (select private.clubes_donde_trabajo()));
create policy "equipo edita socios" on public.socios for update to authenticated
  using (club_id in (select private.clubes_donde_trabajo()))
  with check (club_id in (select private.clubes_donde_trabajo()));

-- ---------------------------------------------------------------- fotos
-- canchas: público. socios: privado, se ve con enlaces firmados.
-- Rutas: canchas/<club>/<archivo> y socios/<club>/<socio>/<archivo>.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('canchas', 'canchas', true, 4194304, '{image/jpeg,image/png,image/webp}'),
  ('socios', 'socios', false, 4194304, '{image/jpeg,image/png,image/webp}')
on conflict (id) do nothing;

create function private.puedo_con_foto(p_bucket text, p_ruta text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_bucket
    when 'canchas' then exists (
      select 1 from private.clubes_donde_soy_dueno() c where c::text = split_part(p_ruta, '/', 1))
    when 'socios' then exists (
      select 1 from public.socios s
      where s.club_id::text = split_part(p_ruta, '/', 1)
        and s.id::text = split_part(p_ruta, '/', 2)
        and (s.user_id = (select auth.uid()) or s.club_id in (select private.clubes_donde_trabajo())))
    else false
  end
$$;
revoke all on function private.puedo_con_foto(text, text) from public, anon, authenticated;
grant execute on function private.puedo_con_foto(text, text) to authenticated;

create policy "ver fotos" on storage.objects for select to authenticated
  using (private.puedo_con_foto(bucket_id, name));
create policy "subir fotos" on storage.objects for insert to authenticated
  with check (private.puedo_con_foto(bucket_id, name));
create policy "borrar fotos" on storage.objects for delete to authenticated
  using (private.puedo_con_foto(bucket_id, name));
