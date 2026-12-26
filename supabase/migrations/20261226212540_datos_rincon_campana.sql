-- Datos del club según el PRD. Después se cambian desde el panel, no acá.
insert into public.clubes (slug, nombre, ciudad) values ('rincon-campana', 'Rincón Campana', 'Campana');

insert into public.canchas (club_id, nombre, deporte, techada, orden)
select c.id, x.nombre, x.deporte::public.deporte, x.techada, x.orden
from public.clubes c, (values
  ('Pádel 1', 'padel', true, 1),
  ('Pádel 2', 'padel', true, 2),
  ('Pádel 3', 'padel', true, 3),
  ('Pádel 4', 'padel', true, 4),
  ('Pádel 5', 'padel', true, 5),
  ('Pádel 6', 'padel', true, 6),
  ('Fútbol 1', 'futbol5', false, 7),
  ('Fútbol 2', 'futbol5', false, 8)
) as x (nombre, deporte, techada, orden)
where c.slug = 'rincon-campana';

insert into public.horarios (club_id, dia, abre_min, cierra_min)
select c.id, d, 480, 1440
from public.clubes c, generate_series(0, 6) d
where c.slug = 'rincon-campana';

insert into public.tarifas (club_id, deporte, duracion_min, precio, sena_pct)
select c.id, x.deporte::public.deporte, x.duracion, x.precio, x.sena
from public.clubes c, (values
  ('padel', 60, 44000, 25),
  ('padel', 90, 56000, 25),
  ('padel', 120, 70000, 25),
  ('futbol5', 60, 50000, 35)
) as x (deporte, duracion, precio, sena)
where c.slug = 'rincon-campana';
