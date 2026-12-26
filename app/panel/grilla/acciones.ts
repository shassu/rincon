"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { errorBase, errorCampos, opcional } from "@/lib/acciones";
import { exigirPersonal } from "@/lib/club";
import { esFecha, fechaCorta } from "@/lib/fechas";
import type { Resultado } from "@/lib/resultado";
import { normalizarTelefono } from "@/lib/telefono";
import { consultarSocios } from "../socios/consulta";

/** puedeSaltear: hay lugares ocupados, pero el resto se puede cargar igual. */
export type ResultadoTurno = Resultado & { puedeSaltear?: boolean };

const minutos = z.coerce.number().int().min(0).max(1440);
const esquema = z
  .object({
    tipo: z.enum(["partido", "clase", "torneo", "otro"]),
    canchas: z.array(z.guid()).min(1, "Elegí al menos una cancha"),
    fecha: z.string().refine(esFecha, "Elegí la fecha"),
    inicio: minutos,
    fin: minutos,
    socio: z.guid().nullable(),
    nombre: opcional(80),
    telefono: z.string().trim(),
    nota: opcional(300),
  })
  .transform((t, ctx) => {
    const telefono = t.tipo === "partido" && !t.socio && t.telefono ? normalizarTelefono(t.telefono) : null;
    if (t.tipo === "partido" && !t.socio) {
      if (!t.nombre) ctx.addIssue({ code: "custom", path: ["nombre"], message: "Poné a nombre de quién es" });
      if (t.telefono && !telefono) {
        ctx.addIssue({ code: "custom", path: ["telefono"], message: "Revisá el celular, con código de área" });
      }
    }
    const { canchas, tipo } = t;
    return {
      canchas,
      tipo,
      valores: {
        p_fecha: t.fecha,
        p_inicio_min: t.inicio,
        p_fin_min: t.fin,
        p_socio: tipo === "partido" ? t.socio : null,
        p_nombre: t.socio && tipo === "partido" ? "" : t.nombre,
        p_telefono: telefono,
        p_nota: t.nota,
      },
    };
  });

const leer = (datos: FormData) =>
  esquema.safeParse({
    ...Object.fromEntries(datos),
    canchas: datos.getAll("canchas"),
    socio: datos.get("socio") || null,
    telefono: datos.get("telefono") ?? "",
  });

export async function cargarTurno(datos: FormData): Promise<ResultadoTurno> {
  const { club, supabase } = await exigirPersonal();
  const leido = leer(datos);
  if (!leido.success) return errorCampos(leido.error);
  const { canchas, tipo, valores } = leido.data;
  const semanal = datos.has("semanal");
  const { data: cargados, error } = await supabase.rpc("cargar_turno", {
    p_club: club.id,
    p_tipo: tipo,
    p_canchas: canchas,
    p_semanal: semanal,
    p_saltear: datos.has("saltear"),
    ...valores,
  });
  if (error?.hint === "ocupado") {
    const { ocupados, libres } = JSON.parse(error.details) as {
      ocupados: { cancha: string; fecha: string }[];
      libres: number;
    };
    // La grilla se actualiza para que se vea qué lo ocupa.
    revalidatePath("/panel/grilla");
    if (ocupados.length === 1 && !libres) return { error: "Ese horario ya está ocupado en esa cancha." };
    const { data: nombres } = await supabase.from("canchas").select("id, nombre").in("id", canchas).order("orden");
    const lista = (nombres ?? []).flatMap(({ id, nombre }) =>
      ocupados.filter((o) => o.cancha === id).map((o) => (semanal ? `${nombre} el ${fechaCorta(o.fecha)}` : nombre)),
    );
    const resto = lista.length > 6 ? ` y ${lista.length - 6} más` : "";
    return { error: `Ya está ocupado: ${lista.slice(0, 6).join(", ")}${resto}.`, puedeSaltear: libres > 0 };
  }
  if (error) return errorBase(error);
  revalidatePath("/panel/grilla");
  const que = tipo === "partido" ? "Reserva cargada" : "Bloqueo cargado";
  return { ok: semanal ? `${que}: ${cargados} fechas, y se sigue renovando sola.` : `${que}.` };
}

export async function editarTurno(id: string, datos: FormData): Promise<ResultadoTurno> {
  const { supabase } = await exigirPersonal();
  const leido = leer(datos);
  if (!leido.success) return errorCampos(leido.error);
  const { canchas, valores } = leido.data;
  const { error } = await supabase.rpc("editar_turno", { p_id: id, p_cancha: canchas[0], ...valores });
  if (error) return errorBase(error);
  revalidatePath("/panel/grilla");
  return { ok: "Cambios guardados." };
}

export async function cancelarTurno(id: string, siguientes: boolean): Promise<Resultado> {
  const { supabase } = await exigirPersonal();
  const { error } = await supabase.rpc("cancelar_turno", { p_id: id, p_siguientes: siguientes });
  if (error) return errorBase(error);
  revalidatePath("/panel/grilla");
  return { ok: "Turno cancelado." };
}

/** El precio sale siempre de la base; la pantalla solo lo muestra. */
export async function cotizarTurno(cancha: string, fecha: string, inicio: number, fin: number) {
  const { supabase } = await exigirPersonal();
  const { data } = await supabase.rpc("cotizar_turno", {
    p_cancha: cancha,
    p_fecha: fecha,
    p_inicio_min: inicio,
    p_fin_min: fin,
  });
  return data?.[0] ?? null;
}

export async function buscarSocios(q: string) {
  const { club, supabase } = await exigirPersonal();
  const { data } = await consultarSocios(supabase, club.id, { q: q.slice(0, 80), categoria: "", bajas: false }).limit(6);
  return (data ?? []).map(({ id, nombre, apellido, telefono, categoria }) => ({ id, nombre, apellido, telefono, categoria }));
}
