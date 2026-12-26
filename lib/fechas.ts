import { DIAS } from "./formato";

// Las fechas viajan como "2026-12-26", en hora del club. Las cuentas se hacen en UTC
// para que no las corra la zona horaria del navegador ni la del servidor.

const MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");
const aUtc = (fecha: string) => new Date(`${fecha}T00:00:00Z`);

export function esFecha(texto: unknown): texto is string {
  if (typeof texto !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const d = aUtc(texto);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(texto);
}

export function sumarDias(fecha: string, dias: number): string {
  const d = aUtc(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** 0 = domingo, igual que en la base. */
export const diaSemana = (fecha: string) => aUtc(fecha).getUTCDay();

/** De lunes a domingo, la semana que contiene esa fecha. */
export function semanaDe(fecha: string): string[] {
  const lunes = sumarDias(fecha, -((diaSemana(fecha) + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
}

/** Qué día y qué minuto es ahora en el club. */
export function ahoraEn(zona: string, instante = new Date()): { fecha: string; min: number } {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: zona,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instante);
  const p = (tipo: string) => partes.find((x) => x.type === tipo)!.value;
  return { fecha: `${p("year")}-${p("month")}-${p("day")}`, min: Number(p("hour")) * 60 + Number(p("minute")) };
}

/** "Sábado 26 de diciembre" */
export function fechaLarga(fecha: string): string {
  const [, mes, dia] = fecha.split("-").map(Number);
  return `${DIAS[diaSemana(fecha)]} ${dia} de ${MESES[mes - 1]}`;
}

/** "sáb 26/12" */
export function fechaCorta(fecha: string): string {
  const [, mes, dia] = fecha.split("-").map(Number);
  return `${DIAS[diaSemana(fecha)].slice(0, 3).toLowerCase()} ${dia}/${mes}`;
}

/** "28 de diciembre al 3 de enero" */
export function rangoSemana(dias: string[]): string {
  const [a, b] = [dias[0], dias[dias.length - 1]].map((f) => f.split("-").map(Number));
  const inicio = a[1] === b[1] ? `${a[2]}` : `${a[2]} de ${MESES[a[1] - 1]}`;
  return `${inicio} al ${b[2]} de ${MESES[b[1] - 1]}`;
}
