"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { correo, errorBase, errorCampos, opcional, texto } from "@/lib/acciones";
import { exigirDueno } from "@/lib/club";
import { DIAS, SEMANA } from "@/lib/formato";
import type { Resultado } from "@/lib/resultado";

const color = z.string().regex(/^#[0-9a-f]{6}$/i, "Elegí un color");

export async function guardarClub(_: Resultado, datos: FormData): Promise<Resultado> {
  const { club, supabase } = await exigirDueno();
  const leido = z
    .object({
      nombre: texto(80, "Falta el nombre del club"),
      ciudad: opcional(80),
      direccion: opcional(120),
      telefono: opcional(40),
      color_principal: color,
      color_acento: color,
      intervalo_inicio_min: z.coerce.number().pipe(z.literal([15, 30, 60])),
    })
    .safeParse(Object.fromEntries(datos));
  if (!leido.success) return errorCampos(leido.error);
  const { error } = await supabase.from("clubes").update(leido.data).eq("id", club.id).select("id").single();
  if (error) return errorBase(error);
  revalidatePath("/", "layout");
  return { ok: "Los datos del club quedaron guardados." };
}

export async function guardarHorarios(_: Resultado, datos: FormData): Promise<Resultado> {
  const { club, supabase } = await exigirDueno();
  const minutos = z.coerce.number().int().min(0).max(1440);
  const filas = [];
  for (const dia of SEMANA) {
    const abre = minutos.safeParse(datos.get(`abre-${dia}`));
    const cierra = minutos.safeParse(datos.get(`cierra-${dia}`));
    if (!abre.success || !cierra.success) return { error: `Revisá el horario del ${DIAS[dia].toLowerCase()}.` };
    if (cierra.data <= abre.data) {
      return { error: `${DIAS[dia]}: la hora de cierre tiene que ser después de la de apertura.` };
    }
    filas.push({
      club_id: club.id,
      dia,
      abierto: datos.has(`abierto-${dia}`),
      abre_min: abre.data,
      cierra_min: cierra.data,
    });
  }
  const { error } = await supabase.from("horarios").upsert(filas);
  if (error) return errorBase(error);
  revalidatePath("/", "layout");
  return { ok: "Los horarios quedaron guardados." };
}

export async function guardarTarifa(id: string | null, _: Resultado, datos: FormData): Promise<Resultado> {
  const { club, supabase } = await exigirDueno();
  const leido = z
    .object({
      deporte: z.enum(["padel", "futbol5"]),
      duracion_min: z.coerce.number().int().min(30).max(240).multipleOf(30),
      precio: z
        .string()
        .transform((v) => v.replace(/[$.\s]/g, ""))
        .pipe(z.string().regex(/^[1-9]\d{0,7}$/, "Escribí el precio en pesos, sin centavos"))
        .transform(Number),
      sena_pct: z.coerce.number("Entre 0 y 100").int("Sin decimales").min(0, "Entre 0 y 100").max(100, "Entre 0 y 100"),
      cancha_id: z.union([z.literal("").transform(() => null), z.guid()]),
      desde_min: z.coerce.number().int().min(0).max(1439),
      hasta_min: z.coerce.number().int().min(1).max(1440),
      dias: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Elegí al menos un día"),
    })
    .refine((t) => t.hasta_min > t.desde_min, { path: ["hasta_min"], message: "Tiene que ser después de la hora de inicio" })
    .safeParse({ ...Object.fromEntries(datos), dias: datos.getAll("dias") });
  if (!leido.success) return errorCampos(leido.error);

  if (leido.data.cancha_id) {
    const { data: cancha } = await supabase
      .from("canchas")
      .select("deporte")
      .eq("club_id", club.id)
      .eq("id", leido.data.cancha_id)
      .maybeSingle();
    if (cancha?.deporte !== leido.data.deporte) return { campos: { cancha_id: "Esa cancha es de otro deporte" } };
  }

  const { error } = id
    ? await supabase.from("tarifas").update(leido.data).eq("id", id).eq("club_id", club.id).select("id").single()
    : await supabase.from("tarifas").insert({ ...leido.data, club_id: club.id });
  if (error) return errorBase(error);
  revalidatePath("/", "layout");
  redirect("/panel/configuracion/precios");
}

export async function borrarTarifa(id: string): Promise<Resultado> {
  const { club, supabase } = await exigirDueno();
  const { error } = await supabase.from("tarifas").delete().eq("id", id).eq("club_id", club.id).select("id").single();
  if (error) return errorBase(error);
  revalidatePath("/", "layout");
  redirect("/panel/configuracion/precios");
}

export async function invitar(_: Resultado, datos: FormData): Promise<Resultado> {
  const { club, supabase } = await exigirDueno();
  const leido = z
    .object({ nombre: texto(80, "Falta el nombre"), email: correo, rol: z.enum(["dueno", "encargado"]) })
    .safeParse(Object.fromEntries(datos));
  if (!leido.success) return errorCampos(leido.error);
  const { error } = await supabase.from("personal").insert({ ...leido.data, club_id: club.id });
  if (error) return errorBase(error);
  revalidatePath("/panel/configuracion/equipo");
  return { ok: `Listo. Avisale a ${leido.data.nombre} que cree su cuenta con ${leido.data.email}.` };
}

export async function cambiarRol(id: string, rol: "dueno" | "encargado"): Promise<Resultado> {
  const { club, supabase } = await exigirDueno();
  const { error } = await supabase
    .from("personal")
    .update({ rol: z.enum(["dueno", "encargado"]).parse(rol) })
    .eq("id", id)
    .eq("club_id", club.id)
    .select("id")
    .single();
  if (error) return errorBase(error);
  revalidatePath("/panel/configuracion/equipo");
  return {};
}

export async function sacarDelEquipo(id: string): Promise<Resultado> {
  const { club, supabase } = await exigirDueno();
  const { error } = await supabase.from("personal").delete().eq("id", id).eq("club_id", club.id).select("id").single();
  if (error) return errorBase(error);
  revalidatePath("/panel/configuracion/equipo");
  return {};
}
