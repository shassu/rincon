# Rincón Campana

Sistema de gestión del club: canchas, socios, precios y, más adelante, reservas. El alcance completo está en [PRD.md](PRD.md).

Hoy está la función 1, la base del club: roles, canchas, horarios, precios y fichas de socios.

## Correrla en tu computadora

Hace falta Node 22.

```bash
npm install
npm run dev
```

Queda en http://localhost:3000.

## Quién puede qué

| | Jugador | Encargado | Dueño |
| --- | --- | --- | --- |
| Ver y corregir su propia ficha | Sí | Sí | Sí |
| Cargar, editar y exportar socios | | Sí | Sí |
| Canchas, horarios, precios, colores y equipo | | | Sí |

Estos permisos los aplica la base de datos (RLS), no solo la pantalla.

Una persona entra al equipo cuando crea su cuenta con el correo que cargó un dueño en Configuración, Equipo. Al primer dueño se lo carga a mano, una sola vez, desde el editor SQL de Supabase:

```sql
insert into personal (club_id, email, nombre, rol)
select id, 'correo@del.dueño', 'Nombre', 'dueno' from clubes where slug = 'rincon-campana';
```

## Base de datos

- Las migraciones están en `supabase/migrations`, con el mismo número que tienen en Supabase.
- El precio y la seña salen siempre de la función `cotizar`. Gana la tarifa de una cancha puntual y, después, la de ciertos días u horarios.
- En Supabase, "Confirm email" tiene que quedar prendido: las cuentas se unen a su ficha o al equipo por el correo confirmado.
- Los horarios se guardan en minutos desde las 00:00 (1440 son las 24:00) y los días van de 0, domingo, a 6, sábado.

## Al publicarla

1. En Vercel, importar el repositorio y publicar. No hace falta cargar variables: las públicas están en `.env`. En otro hosting, definir `SITE_URL` con la dirección real.
2. En Supabase, Authentication, URL Configuration: poner esa dirección como Site URL y agregar `https://la-direccion/auth/confirm` a las Redirect URLs.
3. Conectar un servicio de correo (Resend) en Authentication, SMTP. El que trae Supabase es solo para pruebas.

## Pruebas

```bash
npm test          # permisos, precios y formatos; no necesita Supabase
npm run typecheck
npm run lint
```
