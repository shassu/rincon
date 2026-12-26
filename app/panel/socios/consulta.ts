import "server-only";
import type { crearCliente } from "@/lib/supabase/servidor";

export type Filtros = { q: string; categoria: string; bajas: boolean };

export function leerFiltros(params: Record<string, string | string[] | undefined>): Filtros {
  const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  return { q: uno(params.q).slice(0, 80), categoria: uno(params.categoria), bajas: uno(params.bajas) === "1" };
}

/** Los socios del club que cumplen los filtros, ordenados por apellido. */
export function consultarSocios(
  supabase: Awaited<ReturnType<typeof crearCliente>>,
  clubId: string,
  { q, categoria, bajas }: Filtros,
) {
  let consulta = supabase
    .from("socios")
    .select("*", { count: "exact" })
    .eq("club_id", clubId)
    .eq("activo", !bajas)
    .order("apellido")
    .order("nombre")
    .order("id");
  if (categoria === "sin") consulta = consulta.is("categoria", null);
  else if (/^[1-8]$/.test(categoria)) consulta = consulta.eq("categoria", Number(categoria));

  // Un teléfono escrito con espacios o guiones se busca por sus números.
  const telefono = /^[\d\s()+\-]{4,}$/.test(q) ? q.replace(/\D/g, "") : null;
  const palabras = telefono
    ? [telefono]
    : q.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").split(/\s+/).filter(Boolean);
  for (const palabra of palabras) {
    consulta = consulta.like("busqueda", `%${palabra.replace(/[\\%_]/g, "\\$&")}%`);
  }
  return consulta;
}
