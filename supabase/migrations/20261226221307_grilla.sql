-- Función 2 del PRD: la grilla. Reservas cargadas por el club, turnos fijos y bloqueos.

create extension if not exists btree_gist with schema extensions;

-- 'partido' es una reserva con precio; el resto son bloqueos de la cancha, sin cobro.
create type public.tipo_turno as enum ('partido', 'clase', 'torneo', 'otro');
create type public.estado_reserva as enum ('confirmada', 'cancelada');

alter table public.canchas add constraint canchas_club_id_id_key unique (club_id, id);
alter table public.socios add constraint socios_club_id_id_key unique (club_id, id);

-- ---------------------------------------------------------------- tablas

-- Lo que se repite todas las semanas. Sus turnos se cargan como reservas comunes
-- hasta private.dias_adelante(); una tarea diaria va agregando los que siguen.
create table public.turnos_fijos (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id),
  cancha_id uuid not null,
  tipo public.tipo_turno not null,
  desde date not null,
  -- Último día que vale. Null: sin fecha de fin.
  hasta date,
  cargado_hasta date,
  inicio_min smallint not null,
  fin_min smallint not null,
  socio_id uuid,
  nombre text not null default '',
  telefono text,
  nota text not null default '',
  creado_por uuid references auth.users (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  foreign key (club_id, cancha_id) references public.canchas (club_id, id),
  foreign key (club_id, socio_id) references public.socios (club_id, id),
  unique (club_id, id)
);
create index turnos_fijos_cancha_idx on public.turnos_fijos (club_id, cancha_id);
create index turnos_fijos_socio_idx on public.turnos_fijos (club_id, socio_id);

-- Todo lo que ocupa una cancha está acá, incluso los bloqueos: así una sola regla
-- impide que dos cosas se pisen. La fecha y los minutos son en hora del club.
create table public.reservas (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubes (id),
  cancha_id uuid not null,
  tipo public.tipo_turno not null,
  estado public.estado_reserva not null default 'confirmada',
  fecha date not null,
  inicio_min smallint not null check (inicio_min between 0 and 1439),
  fin_min smallint not null check (fin_min between 1 and 1440),
  -- A nombre de quién: un socio, o un nombre suelto si no tiene ficha.
  -- En los bloqueos, nombre es el título ("Clase de Marcos").
  socio_id uuid,
  nombre text not null default '' check (length(nombre) <= 80),
  telefono text check (telefono ~ '^\+[1-9][0-9]{7,14}$'),
  nota text not null default '' check (length(nota) <= 300),
  precio integer check (precio >= 0),
  sena integer check (sena between 0 and precio),
  turno_fijo_id uuid,
  creado_por uuid references auth.users (id) on delete set null,
  cancelado_por uuid references auth.users (id) on delete set null,
  cancelado_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  check (fin_min > inicio_min),
  constraint reservas_precio check ((tipo = 'partido') = (precio is not null and sena is not null)),
  constraint reservas_titular check (
    case when tipo = 'partido' then socio_id is not null or trim(nombre) <> '' else socio_id is null end),
  constraint reservas_cancelacion check ((estado = 'cancelada') = (cancelado_en is not null)),
  foreign key (club_id, cancha_id) references public.canchas (club_id, id),
  constraint reservas_socio foreign key (club_id, socio_id) references public.socios (club_id, id),
  foreign key (club_id, turno_fijo_id) references public.turnos_fijos (club_id, id),
  -- La regla central: nunca dos turnos en la misma cancha y horario.
  constraint reservas_sin_superponer exclude using gist (
    cancha_id with =, fecha with =, int4range(inicio_min, fin_min) with &&
  ) where (estado <> 'cancelada')
);
create index reservas_grilla_idx on public.reservas (club_id, fecha);
create index reservas_cancha_idx on public.reservas (club_id, cancha_id);
create index reservas_socio_idx on public.reservas (club_id, socio_id);
create index reservas_turno_fijo_idx on public.reservas (club_id, turno_fijo_id);

create trigger actualizado before update on public.turnos_fijos for each row execute function private.marcar_actualizado();
create trigger actualizado before update on public.reservas for each row execute function private.marcar_actualizado();

-- ---------------------------------------------------------------- reglas

-- Hasta cuántos días adelante se puede cargar. Los turnos fijos ocupan su lugar
-- una semana más allá, para que nadie les gane.
create function private.dias_adelante() returns integer
language sql immutable set search_path = '' as $$ select 180 $$;

create function private.hoy(p_club uuid) returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone zona_horaria)::date from public.clubes where id = p_club
$$;

-- Lo mismo que cotizar, con fecha y minutos en hora del club.
create function public.cotizar_turno(p_cancha uuid, p_fecha date, p_inicio_min integer, p_fin_min integer)
returns table (precio integer, sena integer)
language sql stable set search_path = '' as $$
  select q.precio, q.sena
  from public.canchas c
  join public.clubes cl on cl.id = c.club_id
  cross join lateral public.cotizar(
    c.id, (p_fecha + make_interval(mins => p_inicio_min)) at time zone cl.zona_horaria, p_fin_min - p_inicio_min) q
  where c.id = p_cancha
$$;

-- Los mensajes con hint 'turno' se muestran tal cual en la pantalla.
create function private.validar_turno(
  p_club uuid, p_cancha uuid, p_fecha date, p_inicio_min integer, p_fin_min integer
) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoy date := private.hoy(p_club);
  v_intervalo integer;
  v_horario public.horarios;
begin
  if not exists (select 1 from public.canchas where id = p_cancha and club_id = p_club and activa) then
    raise exception 'Esa cancha no está en uso.' using errcode = 'P0001', hint = 'turno';
  end if;
  if p_fecha is null or p_fecha < v_hoy then
    raise exception 'Esa fecha ya pasó.' using errcode = 'P0001', hint = 'turno';
  end if;
  if p_fecha > v_hoy + private.dias_adelante() then
    raise exception 'Se puede cargar hasta % días adelante.', private.dias_adelante()
      using errcode = 'P0001', hint = 'turno';
  end if;
  select * into v_horario from public.horarios
  where club_id = p_club and dia = extract(dow from p_fecha) and abierto;
  if v_horario is null then
    raise exception 'El club está cerrado ese día.' using errcode = 'P0001', hint = 'turno';
  end if;
  if p_inicio_min is null or p_fin_min is null or p_fin_min <= p_inicio_min then
    raise exception 'La hora de fin tiene que ser después de la de inicio.' using errcode = 'P0001', hint = 'turno';
  end if;
  if p_inicio_min < v_horario.abre_min or p_fin_min > v_horario.cierra_min then
    raise exception 'El turno queda fuera del horario del club.' using errcode = 'P0001', hint = 'turno';
  end if;
  select intervalo_inicio_min into v_intervalo from public.clubes where id = p_club;
  if p_inicio_min % v_intervalo <> 0 then
    raise exception 'Los turnos empiezan cada % minutos.', v_intervalo using errcode = 'P0001', hint = 'turno';
  end if;
end $$;

-- Carga las semanas que faltan de un turno fijo y devuelve las fechas que estaban ocupadas.
create function private.extender_turno_fijo(p_id uuid) returns date[]
language plpgsql security definer set search_path = '' as $$
declare
  t public.turnos_fijos;
  v_tope date;
  v_fecha date;
  v_precio integer;
  v_sena integer;
  v_ocupadas date[] := '{}';
begin
  select * into t from public.turnos_fijos where id = p_id for update;
  v_tope := least(t.hasta, private.hoy(t.club_id) + private.dias_adelante() + 7);
  v_fecha := coalesce(t.cargado_hasta + 7, t.desde);
  while v_fecha <= v_tope loop
    v_precio := null;
    v_sena := null;
    if t.tipo = 'partido' then
      select precio, sena into v_precio, v_sena
      from public.cotizar_turno(t.cancha_id, v_fecha, t.inicio_min, t.fin_min);
      if v_precio is null then
        -- Si sacaron ese precio de la lista, sigue con el último que tuvo.
        select precio, sena into v_precio, v_sena from public.reservas
        where turno_fijo_id = t.id order by fecha desc limit 1;
      end if;
      if v_precio is null then
        raise exception 'No hay un precio cargado para esa duración.' using errcode = 'P0001', hint = 'turno';
      end if;
    end if;
    insert into public.reservas (club_id, cancha_id, tipo, fecha, inicio_min, fin_min, socio_id, nombre,
      telefono, nota, precio, sena, turno_fijo_id, creado_por)
    values (t.club_id, t.cancha_id, t.tipo, v_fecha, t.inicio_min, t.fin_min, t.socio_id, t.nombre,
      t.telefono, t.nota, v_precio, v_sena, t.id, t.creado_por)
    on conflict do nothing;
    if not found then
      v_ocupadas := v_ocupadas || v_fecha;
    end if;
    update public.turnos_fijos set cargado_hasta = v_fecha where id = t.id;
    v_fecha := v_fecha + 7;
  end loop;
  return v_ocupadas;
end $$;

create function private.extender_turnos_fijos() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  for v_id in select id from public.turnos_fijos where hasta is null or hasta > cargado_hasta loop
    perform private.extender_turno_fijo(v_id);
  end loop;
end $$;

-- Un cambio de precios alcanza a los turnos fijos que todavía no se jugaron. Las reservas
-- sueltas conservan el precio con el que se tomaron.
create function private.actualizar_precios_fijos() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_club uuid := case when tg_op = 'DELETE' then old.club_id else new.club_id end;
begin
  update public.reservas r set precio = q.precio, sena = q.sena
  from (
    select x.id, c.precio, c.sena
    from public.reservas x
    cross join lateral public.cotizar_turno(x.cancha_id, x.fecha, x.inicio_min, x.fin_min) c
    where x.club_id = v_club and x.turno_fijo_id is not null and x.tipo = 'partido'
      and x.estado = 'confirmada' and x.fecha > private.hoy(v_club)
  ) q
  where r.id = q.id and (r.precio, r.sena) is distinct from (q.precio, q.sena);
  return null;
end $$;

create trigger precios_fijos after insert or update or delete on public.tarifas
  for each row execute function private.actualizar_precios_fijos();

-- ---------------------------------------------------------------- funciones de la app

-- Carga una reserva o un bloqueo, en una o varias canchas, una vez o todas las semanas.
-- Si algo está ocupado no carga nada y avisa qué, salvo que se pida saltear esos lugares.
create function public.cargar_turno(
  p_club uuid, p_tipo public.tipo_turno, p_canchas uuid[], p_fecha date, p_inicio_min integer, p_fin_min integer,
  p_socio uuid default null, p_nombre text default '', p_telefono text default null, p_nota text default '',
  p_semanal boolean default false, p_saltear boolean default false
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_cancha uuid;
  v_fijo uuid;
  v_precio integer;
  v_sena integer;
  v_fechas date[];
  v_ocupados jsonb := '[]';
  v_cargados integer := 0;
  v_n integer;
begin
  if not exists (select 1 from private.clubes_donde_trabajo() c where c = p_club) then
    raise exception 'Solo el equipo del club carga turnos' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_canchas), 0) = 0 or (p_tipo = 'partido' and cardinality(p_canchas) <> 1) then
    raise exception 'Elegí la cancha.' using errcode = 'P0001', hint = 'turno';
  end if;

  for v_cancha in select distinct c from unnest(p_canchas) c order by c loop
    perform private.validar_turno(p_club, v_cancha, p_fecha, p_inicio_min, p_fin_min);
    if p_semanal then
      insert into public.turnos_fijos (club_id, cancha_id, tipo, desde, inicio_min, fin_min, socio_id, nombre,
        telefono, nota, creado_por)
      values (p_club, v_cancha, p_tipo, p_fecha, p_inicio_min, p_fin_min, p_socio, trim(p_nombre),
        p_telefono, trim(p_nota), v_uid)
      returning id into v_fijo;
      v_fechas := private.extender_turno_fijo(v_fijo);
      select count(*) into v_n from public.reservas where turno_fijo_id = v_fijo;
    else
      v_precio := null;
      v_sena := null;
      if p_tipo = 'partido' then
        select precio, sena into v_precio, v_sena
        from public.cotizar_turno(v_cancha, p_fecha, p_inicio_min, p_fin_min);
        if v_precio is null then
          raise exception 'No hay un precio cargado para esa duración.' using errcode = 'P0001', hint = 'turno';
        end if;
      end if;
      insert into public.reservas (club_id, cancha_id, tipo, fecha, inicio_min, fin_min, socio_id, nombre,
        telefono, nota, precio, sena, creado_por)
      values (p_club, v_cancha, p_tipo, p_fecha, p_inicio_min, p_fin_min, p_socio, trim(p_nombre),
        p_telefono, trim(p_nota), v_precio, v_sena, v_uid)
      on conflict do nothing;
      get diagnostics v_n = row_count;
      v_fechas := case when v_n = 0 then array[p_fecha] else '{}' end;
    end if;
    v_cargados := v_cargados + v_n;
    v_ocupados := v_ocupados || coalesce(
      (select jsonb_agg(jsonb_build_object('cancha', v_cancha, 'fecha', f) order by f) from unnest(v_fechas) f), '[]');
  end loop;

  if v_cargados = 0 or (v_ocupados <> '[]' and not p_saltear) then
    raise exception 'Ese horario ya está ocupado' using errcode = 'P0001', hint = 'ocupado',
      detail = jsonb_build_object('ocupados', v_ocupados, 'libres', v_cargados)::text;
  end if;
  return v_cargados;
end $$;

-- Cambia un turno puntual. El precio se vuelve a calcular solo si cambia de lugar o de horario.
create function public.editar_turno(
  p_id uuid, p_cancha uuid, p_fecha date, p_inicio_min integer, p_fin_min integer,
  p_socio uuid default null, p_nombre text default '', p_telefono text default null, p_nota text default ''
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.reservas;
begin
  select * into r from public.reservas
  where id = p_id and club_id in (select private.clubes_donde_trabajo()) for update;
  if r is null then
    raise exception 'Solo el equipo del club cambia turnos' using errcode = '42501';
  end if;
  if r.estado = 'cancelada' then
    raise exception 'Ese turno ya estaba cancelado.' using errcode = 'P0001', hint = 'turno';
  end if;
  if (r.cancha_id, r.fecha, r.inicio_min::integer, r.fin_min::integer)
     is distinct from (p_cancha, p_fecha, p_inicio_min, p_fin_min) then
    if r.fecha < private.hoy(r.club_id) then
      raise exception 'Ese turno ya pasó.' using errcode = 'P0001', hint = 'turno';
    end if;
    perform private.validar_turno(r.club_id, p_cancha, p_fecha, p_inicio_min, p_fin_min);
    if r.tipo = 'partido' then
      select precio, sena into r.precio, r.sena
      from public.cotizar_turno(p_cancha, p_fecha, p_inicio_min, p_fin_min);
      if r.precio is null then
        raise exception 'No hay un precio cargado para esa duración.' using errcode = 'P0001', hint = 'turno';
      end if;
    end if;
  end if;
  update public.reservas
  set cancha_id = p_cancha, fecha = p_fecha, inicio_min = p_inicio_min, fin_min = p_fin_min, socio_id = p_socio,
      nombre = trim(p_nombre), telefono = p_telefono, nota = trim(p_nota), precio = r.precio, sena = r.sena
  where id = p_id;
exception when exclusion_violation then
  raise exception 'Ese horario ya está ocupado.' using errcode = 'P0001', hint = 'turno';
end $$;

-- Libera la cancha. Con p_siguientes corta el turno fijo desde esa fecha.
create function public.cancelar_turno(p_id uuid, p_siguientes boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.reservas;
begin
  select * into r from public.reservas
  where id = p_id and club_id in (select private.clubes_donde_trabajo());
  if r is null then
    raise exception 'Solo el equipo del club cancela turnos' using errcode = '42501';
  end if;
  if r.fecha < private.hoy(r.club_id) then
    raise exception 'Ese turno ya pasó.' using errcode = 'P0001', hint = 'turno';
  end if;
  if p_siguientes and r.turno_fijo_id is not null then
    -- Primero el turno fijo, en el mismo orden que la tarea diaria.
    update public.turnos_fijos set hasta = least(hasta, r.fecha - 1) where id = r.turno_fijo_id;
    update public.reservas set estado = 'cancelada', cancelado_en = now(), cancelado_por = auth.uid()
    where turno_fijo_id = r.turno_fijo_id and fecha >= r.fecha and estado <> 'cancelada';
  else
    update public.reservas set estado = 'cancelada', cancelado_en = now(), cancelado_por = auth.uid()
    where id = p_id and estado <> 'cancelada';
  end if;
end $$;

-- ---------------------------------------------------------------- permisos

alter table public.turnos_fijos enable row level security;
alter table public.reservas enable row level security;
revoke all on public.turnos_fijos, public.reservas from anon, authenticated;
revoke all on function private.dias_adelante(), private.hoy(uuid),
  private.validar_turno(uuid, uuid, date, integer, integer),
  private.extender_turno_fijo(uuid), private.extender_turnos_fijos(), private.actualizar_precios_fijos()
  from public, anon, authenticated;
revoke all on function public.cotizar_turno(uuid, date, integer, integer),
  public.cargar_turno(uuid, public.tipo_turno, uuid[], date, integer, integer, uuid, text, text, text, boolean, boolean),
  public.editar_turno(uuid, uuid, date, integer, integer, uuid, text, text, text),
  public.cancelar_turno(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.cotizar_turno(uuid, date, integer, integer) to anon, authenticated;
grant execute on function
  public.cargar_turno(uuid, public.tipo_turno, uuid[], date, integer, integer, uuid, text, text, text, boolean, boolean),
  public.editar_turno(uuid, uuid, date, integer, integer, uuid, text, text, text),
  public.cancelar_turno(uuid, boolean)
  to authenticated;

-- Solo lectura y solo para el equipo: se escribe con las funciones de arriba. Las notas son
-- internas, así que lo que vea el jugador de sus reservas (función 3) va por otro lado.
grant select on public.turnos_fijos, public.reservas to authenticated;
create policy "equipo ve turnos fijos" on public.turnos_fijos for select to authenticated
  using (club_id in (select private.clubes_donde_trabajo()));
create policy "equipo ve reservas" on public.reservas for select to authenticated
  using (club_id in (select private.clubes_donde_trabajo()));

-- ---------------------------------------------------------------- en vivo y tarea diaria

alter publication supabase_realtime add table public.reservas;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    -- 06:17 UTC, de madrugada en Argentina.
    perform cron.schedule('extender-turnos-fijos', '17 6 * * *', 'select private.extender_turnos_fijos()');
  end if;
end $$;
