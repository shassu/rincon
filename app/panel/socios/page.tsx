import type { Metadata } from "next";
import Link from "next/link";
import { clasesBoton, clasesEntrada, clasesTarjeta } from "@/components/estilos";
import { Avatar, Encabezado } from "@/components/varios";
import { exigirPersonal, urlsFotosSocios } from "@/lib/club";
import { CATEGORIAS, POSICIONES, categoria } from "@/lib/formato";
import { mostrarTelefono } from "@/lib/telefono";
import { consultarSocios, leerFiltros } from "./consulta";

export const metadata: Metadata = { title: "Socios" };

const POR_PAGINA = 50;

export default async function Socios({ searchParams }: PageProps<"/panel/socios">) {
  const params = await searchParams;
  const filtros = leerFiltros(params);
  const pagina = Math.max(1, Math.min(10_000, Math.trunc(Number(params.pagina)) || 1));
  const { club, supabase } = await exigirPersonal();
  const desde = (pagina - 1) * POR_PAGINA;
  const { data, count, error } = await consultarSocios(supabase, club.id, filtros).range(desde, desde + POR_PAGINA - 1);
  // PGRST103: la página pedida ya no existe.
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const socios = data ?? [];
  const total = count ?? 0;
  const fotos = await urlsFotosSocios(socios.map((s) => s.foto_path));

  const direccion = (cambios: Record<string, string>, base = "/panel/socios") => {
    const p = new URLSearchParams({
      q: filtros.q,
      categoria: filtros.categoria,
      bajas: filtros.bajas ? "1" : "",
      ...cambios,
    });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return p.size ? `${base}?${p}` : base;
  };
  const filtrando = filtros.q || filtros.categoria;

  return (
    <>
      <Encabezado
        titulo={filtros.bajas ? "Socios dados de baja" : "Socios"}
        detalle={`${total} ${total === 1 ? "socio" : "socios"}${filtrando ? " con ese filtro" : ""}`}
      >
        <div className="flex flex-wrap gap-3">
          <a href={direccion({}, "/panel/socios/exportar")} className={clasesBoton.secundario} download>
            Exportar
          </a>
          <Link href="/panel/socios/nuevo" className={clasesBoton.principal}>
            Agregar socio
          </Link>
        </div>
      </Encabezado>

      <form className="mb-5 grid gap-3 sm:grid-cols-[1fr_12rem_auto]" role="search">
        {filtros.bajas && <input type="hidden" name="bajas" value="1" />}
        <input
          type="search"
          name="q"
          defaultValue={filtros.q}
          aria-label="Buscar socios"
          placeholder="Nombre, teléfono o correo"
          className={clasesEntrada}
        />
        <select name="categoria" defaultValue={filtros.categoria} aria-label="Categoría" className={clasesEntrada}>
          <option value="">Todas las categorías</option>
          {CATEGORIAS.map((c) => (
            <option key={c} value={c}>
              {categoria(c)}
            </option>
          ))}
          <option value="sin">Sin categoría</option>
        </select>
        <button className={clasesBoton.secundario}>Buscar</button>
      </form>

      {socios.length ? (
        <ul className={`${clasesTarjeta} divide-y divide-linea overflow-hidden`}>
          {socios.map((s) => (
            <li key={s.id}>
              <Link
                href={`/panel/socios/${s.id}`}
                className="flex items-center gap-4 px-4 py-3 -outline-offset-3 hover:bg-fondo sm:px-6"
              >
                <Avatar nombre={s.nombre} apellido={s.apellido} foto={fotos.get(s.foto_path ?? "")} />
                <span className="min-w-0 flex-1 sm:flex sm:items-center">
                  <span className="block truncate font-semibold sm:flex-1">
                    {s.apellido}, {s.nombre}
                  </span>
                  <span className="block text-sm text-suave tabular-nums sm:w-36">{mostrarTelefono(s.telefono)}</span>
                </span>
                <span className="hidden w-16 text-sm text-suave sm:block">{s.posicion && POSICIONES[s.posicion]}</span>
                <span className="w-18 shrink-0 text-right">
                  {s.categoria ? (
                    <span className="titular text-2xl">{categoria(s.categoria)}</span>
                  ) : (
                    <span className="text-sm text-suave">Sin cat.</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className={`${clasesTarjeta} p-10 text-center`}>
          <p className="titular text-2xl">
            {filtrando ? "Nadie coincide con esa búsqueda" : filtros.bajas ? "No hay bajas" : "Todavía no hay socios"}
          </p>
          {!filtrando && !filtros.bajas && (
            <p className="mt-2 text-suave">Agregalos vos o pasales la dirección de la página para que se registren.</p>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm font-semibold">
        <Link
          href={direccion({ bajas: filtros.bajas ? "" : "1" })}
          className="py-3 underline underline-offset-4"
        >
          {filtros.bajas ? "Ver socios activos" : "Ver dados de baja"}
        </Link>
        {total > POR_PAGINA && (
          <nav aria-label="Páginas" className="flex items-center gap-4">
            {pagina > 1 && (
              <Link href={direccion({ pagina: String(pagina - 1) })} className={clasesBoton.secundario}>
                Anterior
              </Link>
            )}
            <span>
              {pagina} de {Math.ceil(total / POR_PAGINA)}
            </span>
            {desde + POR_PAGINA < total && (
              <Link href={direccion({ pagina: String(pagina + 1) })} className={clasesBoton.secundario}>
                Siguiente
              </Link>
            )}
          </nav>
        )}
      </div>
    </>
  );
}
