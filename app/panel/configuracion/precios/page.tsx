import type { Metadata } from "next";
import Link from "next/link";
import { clasesBoton, clasesTarjeta } from "@/components/estilos";
import { exigirDueno } from "@/lib/club";
import { DEPORTES, hora, pesos, textoDias } from "@/lib/formato";
import type { Deporte } from "@/lib/supabase/tipos";

export const metadata: Metadata = { title: "Precios" };

export default async function Precios() {
  const { club, supabase } = await exigirDueno();
  const [{ data: tarifas }, { data: canchas }] = await Promise.all([
    supabase
      .from("tarifas")
      .select("*")
      .eq("club_id", club.id)
      .order("duracion_min")
      .order("cancha_id", { nullsFirst: true })
      .order("especial")
      .order("desde_min")
      .throwOnError(),
    supabase.from("canchas").select("id, nombre").eq("club_id", club.id).throwOnError(),
  ]);
  const nombres = new Map(canchas.map((c) => [c.id, c.nombre]));

  return (
    <div className="grid max-w-3xl gap-5">
      {(Object.keys(DEPORTES) as Deporte[]).map((deporte) => (
        <section key={deporte} className={`${clasesTarjeta} overflow-hidden`}>
          <h2 className="titular px-6 pt-6 pb-3 text-2xl">{DEPORTES[deporte]}</h2>
          <ul className="divide-y divide-linea">
            {tarifas
              .filter((t) => t.deporte === deporte)
              .map((t) => {
                const condiciones = [
                  t.cancha_id && `Solo ${nombres.get(t.cancha_id)}`,
                  t.especial &&
                    `${textoDias(t.dias)}${t.desde_min > 0 || t.hasta_min < 1440 ? `, de ${hora(t.desde_min)} a ${hora(t.hasta_min)}` : ""}`,
                ].filter(Boolean);
                return (
                  <li key={t.id}>
                    <Link
                      href={`/panel/configuracion/precios/${t.id}`}
                      className="flex items-center justify-between gap-4 px-6 py-4 -outline-offset-3 hover:bg-fondo"
                    >
                      <span>
                        <span className="block font-semibold">{t.duracion_min} minutos</span>
                        {condiciones.length > 0 && (
                          <span className="block text-sm text-suave">{condiciones.join(" · ")}</span>
                        )}
                      </span>
                      <span className="text-right">
                        <span className="titular block text-2xl">{pesos(t.precio)}</span>
                        <span className="block text-sm text-suave">
                          Seña {pesos(Math.round((t.precio * t.sena_pct) / 100))} ({t.sena_pct}%)
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/panel/configuracion/precios/nuevo" className={clasesBoton.principal}>
          Agregar precio
        </Link>
        <p className="max-w-md text-sm text-suave">
          Si se cruzan dos, manda el de una cancha puntual; después, el de ciertos días u horarios.
        </p>
      </div>
    </div>
  );
}
