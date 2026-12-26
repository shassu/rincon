import type { NextRequest } from "next/server";
import { exigirPersonal } from "@/lib/club";
import { POSICIONES, categoria, celdaCsv } from "@/lib/formato";
import { mostrarTelefono } from "@/lib/telefono";
import { consultarSocios, leerFiltros } from "../consulta";

const TANDA = 1000; // Lo máximo que Supabase devuelve por pedido.

/** Baja los socios que se están viendo, en un archivo que abre Excel. */
export async function GET(pedido: NextRequest) {
  const { club, supabase } = await exigirPersonal();
  const filtros = leerFiltros(Object.fromEntries(pedido.nextUrl.searchParams));
  const filas = [["Apellido", "Nombre", "Teléfono", "Correo", "Categoría", "Posición", "Alta"]];
  for (let desde = 0; ; desde += TANDA) {
    const { data, error } = await consultarSocios(supabase, club.id, filtros).range(desde, desde + TANDA - 1);
    if (error && error.code !== "PGRST103") throw new Error(error.message);
    for (const s of data ?? []) {
      filas.push([
        s.apellido,
        s.nombre,
        mostrarTelefono(s.telefono),
        s.email ?? "",
        s.categoria ? categoria(s.categoria) : "",
        s.posicion ? POSICIONES[s.posicion] : "",
        new Date(s.creado_en).toLocaleDateString("es-AR", { timeZone: club.zona_horaria }),
      ]);
    }
    if ((data?.length ?? 0) < TANDA) break;
  }
  // El BOM hace que Excel lea bien los acentos; separa con ; como el Excel en español.
  const csv = `\uFEFF${filas.map((f) => f.map(celdaCsv).join(";")).join("\r\n")}\r\n`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="socios-${club.slug}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
