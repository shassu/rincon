"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { correo, errorBase, errorCampos, subirFoto, texto } from "@/lib/acciones";
import { exigirPersonal } from "@/lib/club";
import type { Resultado } from "@/lib/resultado";
import { normalizarTelefono } from "@/lib/telefono";

const esquema = z.object({
  nombre: texto(60, "Falta el nombre"),
  apellido: texto(60, "Falta el apellido"),
  telefono: z
    .string()
    .transform(normalizarTelefono)
    .refine((t) => t !== null, "Escribilo con el código de área, por ejemplo 3489 12-3456"),
  email: z.union([z.literal("").transform(() => null), correo], "Revisá el correo"),
  categoria: z.union([
    z.literal("").transform(() => null),
    z.coerce.number().int().min(1).max(8),
  ]),
  posicion: z.union([z.literal("").transform(() => null), z.enum(["drive", "reves"])]),
});

export async function guardarSocio(id: string | null, _: Resultado, datos: FormData): Promise<Resultado> {
  const { club, supabase } = await exigirPersonal();
  const leido = esquema.safeParse(Object.fromEntries(datos));
  if (!leido.success) return errorCampos(leido.error);
  const valores = { ...leido.data, telefono: leido.data.telefono!, activo: datos.has("activo") };

  const guardado = id
    ? await supabase.from("socios").update(valores).eq("id", id).eq("club_id", club.id).select("id, foto_path").single()
    : await supabase.from("socios").insert({ ...valores, club_id: club.id }).select("id, foto_path").single();
  if (guardado.error) return errorBase(guardado.error);
  const socio = guardado.data;

  const foto = await subirFoto(supabase, "socios", `${club.id}/${socio.id}`, datos.get("foto"));
  if (foto.ruta) {
    const { error } = await supabase.from("socios").update({ foto_path: foto.ruta }).eq("id", socio.id);
    if (error) return errorBase(error);
    if (socio.foto_path) await supabase.storage.from("socios").remove([socio.foto_path]);
  }
  revalidatePath("/panel/socios");
  // Si la foto falló, la ficha ya existe: se sigue desde ella para no cargarla dos veces.
  if (foto.error) {
    if (id) return { error: `Guardamos los datos, pero no la foto. ${foto.error}` };
    redirect(`/panel/socios/${socio.id}?foto=error`);
  }
  redirect("/panel/socios");
}
