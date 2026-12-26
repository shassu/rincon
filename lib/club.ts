import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SUPABASE_URL } from "./supabase/entorno";
import { crearCliente } from "./supabase/servidor";
import type { Club, Personal } from "./supabase/tipos";

/** El club de esta instalación. Cuando haya varios, se va a elegir por dominio. */
export const obtenerClub = cache(async (): Promise<Club> => {
  const supabase = await crearCliente();
  const { data, error } = await supabase
    .from("clubes")
    .select("*")
    .eq("slug", process.env.CLUB_SLUG || "rincon-campana")
    .single();
  if (error) throw new Error(`No se pudo leer el club: ${error.message}`);
  return data;
});

export const obtenerUsuario = cache(async () => {
  const supabase = await crearCliente();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ?? null;
});

export const obtenerPersonal = cache(async (): Promise<Personal | null> => {
  const usuario = await obtenerUsuario();
  if (!usuario) return null;
  const club = await obtenerClub();
  const supabase = await crearCliente();
  const { data, error } = await supabase
    .from("personal")
    .select("*")
    .eq("club_id", club.id)
    .eq("user_id", usuario.sub)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el equipo: ${error.message}`);
  return data;
});

/** Después de ingresar: une la cuenta con lo que el club ya cargó y lleva a cada uno a su lugar. */
export async function entrar(): Promise<never> {
  const supabase = await crearCliente();
  await supabase.rpc("vincular_cuenta").throwOnError();
  redirect((await obtenerPersonal()) ? "/panel/canchas" : "/mi-ficha");
}

/** Para páginas del panel: deja pasar al equipo del club y manda al resto a su ficha. */
export async function exigirPersonal() {
  const personal = await obtenerPersonal();
  if (!personal) redirect("/mi-ficha");
  return { personal, club: await obtenerClub(), supabase: await crearCliente() };
}

export async function exigirDueno() {
  const contexto = await exigirPersonal();
  if (contexto.personal.rol !== "dueno") redirect("/panel/socios");
  return contexto;
}

export const urlFotoCancha = (ruta: string | null) =>
  ruta && `${SUPABASE_URL}/storage/v1/object/public/canchas/${ruta}`;

/** Enlaces temporales a fotos de socios, que son privadas. */
export async function urlsFotosSocios(rutas: (string | null)[]): Promise<Map<string, string>> {
  const pedidas = rutas.filter((r) => r !== null);
  if (!pedidas.length) return new Map();
  const supabase = await crearCliente();
  const { data } = await supabase.storage.from("socios").createSignedUrls(pedidas, 3600);
  return new Map((data ?? []).flatMap((f) => (f.path && f.signedUrl ? [[f.path, f.signedUrl]] : [])));
}
