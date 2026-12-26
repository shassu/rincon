import Link from "next/link";
import { DibujoCancha } from "@/components/cancha";
import { clasesBoton, clasesTarjeta } from "@/components/estilos";
import { Marca } from "@/components/varios";
import { obtenerClub, obtenerPersonal, obtenerUsuario } from "@/lib/club";
import { DEPORTES, SEMANA, hora, pesos, textoDias } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/servidor";
import type { Deporte } from "@/lib/supabase/tipos";

export default async function Inicio() {
  const [club, usuario, supabase] = await Promise.all([obtenerClub(), obtenerUsuario(), crearCliente()]);
  const cuenta = (await obtenerPersonal()) ? "/panel" : "/mi-ficha";
  const [canchas, tarifas, horarios] = await Promise.all([
    supabase.from("canchas").select("deporte, techada").eq("club_id", club.id).eq("activa", true).throwOnError(),
    supabase
      .from("tarifas")
      .select("*")
      .eq("club_id", club.id)
      .eq("especial", false)
      .is("cancha_id", null)
      .order("duracion_min")
      .throwOnError(),
    supabase.from("horarios").select("*").eq("club_id", club.id).throwOnError(),
  ]);

  // Días con el mismo horario, juntos en un renglón.
  const renglones = new Map<string, number[]>();
  for (const dia of SEMANA) {
    const h = horarios.data.find((x) => x.dia === dia);
    const texto = h?.abierto ? `${hora(h.abre_min)} a ${hora(h.cierra_min)}` : "Cerrado";
    renglones.set(texto, [...(renglones.get(texto) ?? []), dia]);
  }

  return (
    <>
      <div className="bg-club text-sobre-club">
        <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 p-5">
          <Marca club={club} />
          <Link href={usuario ? cuenta : "/ingresar"} className="rounded-lg px-3 py-3 font-semibold hover:underline">
            {usuario ? "Mi cuenta" : "Ingresar"}
          </Link>
        </header>
        <div className="mx-auto max-w-5xl px-5 pt-10 pb-28 sm:pt-16">
          <h1 className="titular max-w-2xl text-5xl text-balance sm:text-7xl">Pádel y fútbol&nbsp;5 en {club.ciudad}</h1>
          {!usuario && (
            <Link href="/registrarme" className={`${clasesBoton.principal} mt-8 min-h-13 px-7 text-lg`}>
              Crear mi cuenta
            </Link>
          )}
        </div>
      </div>

      <main className="mx-auto -mt-16 max-w-5xl px-5 pb-16">
        <div className="grid gap-5 md:grid-cols-2">
          {(Object.keys(DEPORTES) as Deporte[]).map((deporte) => {
            const suyas = canchas.data.filter((c) => c.deporte === deporte);
            if (!suyas.length) return null;
            return (
              <section key={deporte} className={`${clasesTarjeta} overflow-hidden`}>
                <DibujoCancha deporte={deporte} className="h-36 w-full" />
                <div className="p-6">
                  <h2 className="titular text-2xl">{DEPORTES[deporte]}</h2>
                  <p className="mt-1 text-suave">
                    {suyas.length} {suyas.length === 1 ? "cancha" : "canchas"}
                    {suyas.every((c) => c.techada) && (suyas.length === 1 ? " techada" : " techadas")}
                  </p>
                  <dl className="mt-5 divide-y divide-linea">
                    {tarifas.data
                      .filter((t) => t.deporte === deporte)
                      .map((t) => (
                        <div key={t.id} className="flex items-baseline justify-between py-3">
                          <dt>{t.duracion_min} minutos</dt>
                          <dd className="titular text-2xl">{pesos(t.precio)}</dd>
                        </div>
                      ))}
                  </dl>
                </div>
              </section>
            );
          })}
        </div>
        <section className={`${clasesTarjeta} mt-5 grid gap-6 p-6 sm:grid-cols-2`}>
          <div>
            <h2 className="titular mb-3 text-2xl">Horarios</h2>
            {[...renglones].map(([texto, dias]) => (
              <p key={texto} className="flex justify-between gap-4 py-1">
                <span>{textoDias(dias)}</span>
                <span className="font-semibold tabular-nums">{texto}</span>
              </p>
            ))}
          </div>
          {(club.direccion || club.telefono) && (
            <div>
              <h2 className="titular mb-3 text-2xl">Dónde estamos</h2>
              {club.direccion && <p>{[club.direccion, club.ciudad].filter(Boolean).join(", ")}</p>}
              {club.telefono && <p className="mt-1">{club.telefono}</p>}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
