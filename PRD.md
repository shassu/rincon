# PRD: Sistema de gestión para clubes de pádel


- Nombre del club: [Rincón Campana]
- Ciudad: [Campana]
- Canchas: [ 6 canchas de padel techadas, 2 canchas de futbol 5]. El club también tiene 1 gimnasio y un salón de eventos, que quedan para después
- Horario: de 08:00 a 24:00, todos los días
- Duración del turno:
  - Pádel: 60, 90 o 120 minutos. La mayoría son de 90
  - Fútbol 5: 60 minutos
  - Clases de pádel: 60 minutos, habitualmente en los horarios casi sin uso para partidos libres
- Precio por turno:
  - Pádel 60 minutos: $44.000
  - Pádel 90 minutos: $56.000
  - Pádel 120 minutos: $70.000
  - Fútbol 5, 60 minutos: $50.000
  - Clases de pádel: PENDIENTE, precio sin definir
- Seña para reservar:
  - Pádel: 25% del valor de la cancha ($11.000, $14.000 o $17.500 según la duración)
  - Fútbol 5: 35% del valor de la cancha ($17.500)
- Colores del club: [Ej:  negro y lima #D8F23C]


## RESUMEN
Una aplicación web para que un Spot Deportivo con canchas de padel y futbol maneje sus canchas, sus socios
y sus reservas en un solo lugar. Los jugadores reservan y pagan la seña desde
el celular, el club ve todo en una grilla en vivo, el sistema completa los
partidos a los que les falta un jugador, llena los horarios vacíos con promos
y muestra los números del club.
Problema que resuelve: reservas por WhatsApp y en un cuaderno, turnos que se
pierden porque nadie pagó la seña, partidos que se caen porque falta uno y
canchas vacías en la siesta.

## USUARIOS
- Jugador: reserva, paga la seña, recibe avisos y se suma a partidos.
- Encargado: maneja la grilla del día, carga reservas a mano y cobra saldos.
- Dueño del club: configura canchas y precios, aprueba promos y mira los números.
- Dueño del sistema (yo), para más adelante: doy de alta a cada club y veo su
  plan, sus pagos y cuántos mensajes usó. Nunca veo los datos de sus socios.

## FUNCIONES (EN ESTE ORDEN)
1. La base del club: roles, canchas, horarios, precios y fichas de socios con
   categoría (de 8va a 1ra) y posición (drive o revés).
2. La grilla en vivo: vista por día y por semana, turnos fijos, bloqueos por
   clases o torneos y carga manual de reservas.
3. Reserva y seña: el jugador elige cancha y horario desde el celular y paga la
   seña con Mercado Pago. El saldo se paga en el club. El día anterior le llega
   un recordatorio.
4. Falta uno: si a un partido le falta un jugador, aviso por WhatsApp a los
   socios del mismo nivel que están libres. El primero que confirma entra.
5. Horarios muertos: detección de turnos vacíos y promos para llenarlos.
6. Los números del club: ocupación por cancha, ingresos, reservas, horarios más
   pedidos y mejores clientes.

## PANTALLAS
Reservar (jugador), mis reservas, ficha del socio, grilla del club, detalle del
turno, canchas, socios, partidos incompletos, promos, panel de números y
configuración del club.

## BASE DE DATOS
clubes, canchas, horarios, socios, reservas, jugadores_por_reserva, pagos,
promos, avisos, consentimientos, planes, suscripciones y mensajes usados del mes.
Todas las tablas guardan a qué club pertenece cada dato.
Cada jugador solo ve sus reservas y sus datos. El encargado y el dueño ven todo
lo de su club.

## REGLAS DE NEGOCIO
- Nunca se puede reservar dos veces la misma cancha en el mismo horario: se
  controla en la base de datos, no solo en la pantalla.
- El precio, la seña y los descuentos se calculan siempre en el servidor, nunca
  en el navegador.
- Una reserva se confirma solo cuando Mercado Pago avisa al servidor que el pago
  fue aprobado, nunca por la página de retorno.
- Un turno en proceso de pago queda retenido 10 minutos; si no se paga, se libera.
- Cancelación con más de 24 horas de anticipación: se devuelve la seña. Con
  menos: la seña queda para el club.
- Esa política se muestra y se acepta antes de pagar. El botón de arrepentimiento
  va a simple vista en la primera pantalla, sin pedir registro.
- Las invitaciones por WhatsApp ("falta uno" y promos) se mandan solo a socios que
  aceptaron recibirlas, y como máximo una por día a cada socio. El recordatorio
  de un turno propio no cuenta.
- El cupo de mensajes del plan nunca frena una reserva.
- Los socios y las reservas son del club: se pueden exportar siempre y no se
  borran por falta de pago.

## TECNOLOGÍAS
- Frontend: Next.js
- Base de datos y usuarios: Supabase (con Realtime para la grilla en vivo)
- Pagos: Mercado Pago (Checkout Pro y notificaciones al servidor)
- Mensajes: API oficial de WhatsApp Business (Cloud API)
- Correos: Resend

## DISEÑO
- Estilo claro y moderno: tarjetas blancas sobre gris azulado muy claro (#F2F5FA)
- Barra lateral del panel en el color principal del club (los de MI CLUB)
- Color de acento del club para botones y estados activos; turnos ocupados
  en azul pádel (#1F5BFF)
- Fotos de las canchas y de los jugadores en las tarjetas
- Esquinas bien redondeadas, sombras suaves, números grandes y tipografía clara
- Perfecto en el celular: los jugadores reservan desde ahí

## FUERA DE ESTA VERSIÓN (PARA DESPUÉS)
Gimnasio, salón de eventos, varios clubes en un mismo sistema, cobro automático de la mensualidad, abonos,
lluvia, caja y buffet, torneos y americanos, clases con profesor, factura
electrónica y app nativa. Dejá la base de datos preparada para sumarlos sin
rehacer nada.
