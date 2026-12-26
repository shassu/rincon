import type { Cancha, Horario, Reserva, Socio, Tarifa } from "@/lib/supabase/tipos";

export type SocioBreve = Pick<Socio, "id" | "nombre" | "apellido" | "telefono" | "categoria">;
export type CanchaBreve = Pick<Cancha, "id" | "nombre" | "deporte" | "activa">;
export type Turno = Pick<
  Reserva,
  | "id" | "cancha_id" | "tipo" | "fecha" | "inicio_min" | "fin_min"
  | "nombre" | "telefono" | "nota" | "precio" | "sena" | "turno_fijo_id"
> & { socio: SocioBreve | null };

/** Lo que hace falta del club para cargar un turno. */
export type Configuracion = {
  canchas: CanchaBreve[];
  horarios: Horario[];
  tarifas: Pick<Tarifa, "deporte" | "duracion_min" | "cancha_id">[];
  intervalo: number;
};

/** Un lugar libre de la grilla. */
export type Lugar = { cancha: string; fecha: string; inicio: number };

export const titular = (t: Turno) => (t.socio ? `${t.socio.nombre} ${t.socio.apellido}` : t.nombre);
