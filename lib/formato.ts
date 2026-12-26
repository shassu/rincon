import type { Deporte, Posicion, Rol, TipoTurno } from "./supabase/tipos";

export const DEPORTES: Record<Deporte, string> = { padel: "Pádel", futbol5: "Fútbol 5" };
export const POSICIONES: Record<Posicion, string> = { drive: "Drive", reves: "Revés" };
export const ROLES: Record<Rol, string> = { dueno: "Dueño", encargado: "Encargado" };
export const TIPOS_TURNO: Record<TipoTurno, string> = { partido: "Reserva", clase: "Clase", torneo: "Torneo", otro: "Otro" };
export const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
/** Los días como se leen acá: la semana arranca el lunes. */
export const SEMANA = [1, 2, 3, 4, 5, 6, 0];
export const CATEGORIAS = [8, 7, 6, 5, 4, 3, 2, 1];

const ORDINALES = ["", "1ra", "2da", "3ra", "4ta", "5ta", "6ta", "7ma", "8va"];
export const categoria = (n: number | null) => (n ? ORDINALES[n] : "Sin categoría");

const formatoPesos = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
export const pesos = (n: number) => `$${formatoPesos.format(n)}`;

/** Minutos desde las 00:00 a "08:30". 1440 son las 24:00. */
export const hora = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** "Lunes a viernes", "Sábado y domingo", "Lunes, miércoles y viernes". */
export function textoDias(dias: number[]): string {
  const orden = SEMANA.filter((d) => dias.includes(d));
  if (orden.length === 7) return "Todos los días";
  const nombres = orden.map((d, i) => (i ? DIAS[d].toLowerCase() : DIAS[d]));
  const posiciones = orden.map((d) => SEMANA.indexOf(d));
  const seguidos = posiciones.every((p, i) => i === 0 || p === posiciones[i - 1] + 1);
  if (seguidos && orden.length > 2) return `${nombres[0]} a ${nombres.at(-1)}`;
  if (orden.length === 1) return nombres[0];
  return `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`;
}

/** Blanco o negro, el que mejor se lea sobre ese color. */
export function textoSobre(hex: string): "#ffffff" | "#0b0d10" {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (luz + 0.05) >= (luz + 0.05) / 0.054 ? "#ffffff" : "#0b0d10";
}

/** Escapa un valor para CSV y evita que Excel lo tome como fórmula. */
export function celdaCsv(valor: string): string {
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return /[",;\n\r]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
}
