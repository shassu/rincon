import type { Metadata } from "next";
import Link from "next/link";
import { DibujoCancha } from "@/components/cancha";
import { clasesBoton, clasesTarjeta } from "@/components/estilos";
import { Encabezado } from "@/components/varios";
import { exigirPersonal, urlFotoCancha } from "@/lib/club";
import { DEPORTES } from "@/lib/formato";
import type { Cancha } from "@/lib/supabase/tipos";

export const metadata: Metadata = { title: "Canchas" };

export default async function Canchas() {
  const { club, personal, supabase } = await exigirPersonal();
  const { data: canchas } = await supabase
    .from("canchas")
    .select("*")
    .eq("club_id", club.id)
    .order("orden")
    .throwOnError();
  const esDueno = personal.rol === "dueno";
  const activas = canchas.filter((c) => c.activa).length;

  return (
    <>
      <Encabezado
        titulo="Canchas"
        detalle={activas === canchas.length ? `${activas} en uso` : `${activas} en uso de ${canchas.length}`}
      >
        {esDueno && (
          <Link href="/panel/canchas/nueva" className={clasesBoton.principal}>
            Agregar cancha
          </Link>
        )}
      </Encabezado>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {canchas.map((c) => (
          <li key={c.id}>
            {esDueno ? (
              <Link
                href={`/panel/canchas/${c.id}`}
                className={`${clasesTarjeta} block overflow-hidden transition hover:-translate-y-0.5`}
              >
                <Contenido cancha={c} />
              </Link>
            ) : (
              <div className={`${clasesTarjeta} overflow-hidden`}>
                <Contenido cancha={c} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function Contenido({ cancha }: { cancha: Cancha }) {
  const foto = urlFotoCancha(cancha.foto_path);
  return (
    <>
      <div className={cancha.activa ? "" : "opacity-50 grayscale"}>
        {foto ? (
          // Las fotos ya se suben achicadas.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" className="h-40 w-full object-cover" />
        ) : (
          <DibujoCancha deporte={cancha.deporte} className="h-40 w-full" />
        )}
      </div>
      <div className="flex items-center justify-between gap-3 p-5">
        <div>
          <h2 className="titular text-xl">{cancha.nombre}</h2>
          <p className="mt-1 text-sm text-suave">
            {DEPORTES[cancha.deporte]}
            {cancha.techada && " · Techada"}
          </p>
        </div>
        {!cancha.activa && (
          <span className="rounded-lg bg-fondo px-3 py-1.5 text-sm font-semibold text-suave">Fuera de uso</span>
        )}
      </div>
    </>
  );
}
