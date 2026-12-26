import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { clasesBoton } from "@/components/estilos";
import { Encabezado } from "@/components/varios";
import { exigirPersonal, urlsFotosSocios } from "@/lib/club";
import { leerId } from "@/lib/ids";
import { FormularioSocio } from "../formulario";

export const metadata: Metadata = { title: "Ficha del socio" };

export default async function FichaSocio({ params, searchParams }: PageProps<"/panel/socios/[id]">) {
  const id = await leerId(params);
  const { club, supabase } = await exigirPersonal();
  const { data: socio } = await supabase
    .from("socios")
    .select("*")
    .eq("club_id", club.id)
    .eq("id", id)
    .maybeSingle()
    .throwOnError();
  if (!socio) notFound();
  const foto = (await urlsFotosSocios([socio.foto_path])).get(socio.foto_path ?? "");
  const alta = new Date(socio.creado_en).toLocaleDateString("es-AR", { timeZone: club.zona_horaria, dateStyle: "long" });
  const fallo = (await searchParams).foto === "error";

  return (
    <div className="max-w-3xl">
      <Encabezado
        titulo={`${socio.nombre} ${socio.apellido}`}
        detalle={`En el club desde el ${alta}. ${socio.user_id ? "Tiene cuenta." : "Todavía no creó su cuenta."}`}
      >
        <a
          href={`https://wa.me/${socio.telefono.slice(1)}`}
          target="_blank"
          rel="noreferrer"
          className={clasesBoton.secundario}
        >
          Escribirle por WhatsApp
        </a>
      </Encabezado>
      {fallo && (
        <p role="alert" className="mb-5 rounded-xl bg-rojo/10 px-4 py-3 text-sm font-medium text-rojo">
          La ficha quedó guardada, pero la foto no se pudo subir. Probá elegirla de nuevo.
        </p>
      )}
      <FormularioSocio socio={socio} foto={foto} />
    </div>
  );
}
