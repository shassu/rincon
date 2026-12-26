"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { errorBase, errorCampos, subirFoto, texto } from "@/lib/acciones";
import { exigirDueno } from "@/lib/club";
import type { Resultado } from "@/lib/resultado";

export async function guardarCancha(id: string | null, _: Resultado, datos: FormData): Promise<Resultado> {
  const { club, supabase } = await exigirDueno();
  const leido = z
    .object({
      nombre: texto(40, "Ponele un nombre a la cancha"),
      deporte: z.enum(["padel", "futbol5"]).optional(),
    })
    .safeParse(Object.fromEntries(datos));
  if (!leido.success) return errorCampos(leido.error);
  const { nombre, deporte } = leido.data;
  const valores = { nombre, techada: datos.has("techada"), activa: datos.has("activa") };

  const foto = await subirFoto(supabase, "canchas", club.id, datos.get("foto"));
  if (foto.error) return { error: foto.error };
  const conFoto = foto.ruta ? { ...valores, foto_path: foto.ruta } : valores;

  if (id) {
    const { data: antes } = await supabase.from("canchas").select("foto_path").eq("id", id).maybeSingle();
    const { error } = await supabase.from("canchas").update(conFoto).eq("id", id).eq("club_id", club.id).select("id").single();
    if (error) return errorBase(error);
    if (foto.ruta && antes?.foto_path) await supabase.storage.from("canchas").remove([antes.foto_path]);
  } else {
    if (!deporte) return { campos: { deporte: "Elegí el deporte" } };
    const { data: ultima } = await supabase
      .from("canchas")
      .select("orden")
      .eq("club_id", club.id)
      .order("orden", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await supabase
      .from("canchas")
      .insert({ ...conFoto, club_id: club.id, deporte, orden: (ultima?.orden ?? 0) + 1 });
    if (error) return errorBase(error);
  }
  revalidatePath("/panel/canchas");
  redirect("/panel/canchas");
}
