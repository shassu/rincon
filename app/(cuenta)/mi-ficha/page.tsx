import type { Metadata } from "next";
import { clasesBoton, clasesTarjeta } from "@/components/estilos";
import { Aviso, Campo, Enviar, Formulario, Selector } from "@/components/formulario";
import { CampoFoto } from "@/components/foto";
import { Avatar } from "@/components/varios";
import { obtenerClub, obtenerUsuario, urlsFotosSocios } from "@/lib/club";
import { categoria } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/servidor";
import { mostrarTelefono } from "@/lib/telefono";
import { redirect } from "next/navigation";
import { guardarMiFicha, salir } from "../acciones";

export const metadata: Metadata = { title: "Mi ficha" };

export default async function MiFicha({ searchParams }: PageProps<"/mi-ficha">) {
  const [{ guardada }, club, usuario, supabase] = await Promise.all([
    searchParams,
    obtenerClub(),
    obtenerUsuario(),
    crearCliente(),
  ]);
  if (!usuario) redirect("/ingresar");
  const { data: ficha } = await supabase
    .from("socios")
    .select("*")
    .eq("club_id", club.id)
    .eq("user_id", usuario.sub)
    .maybeSingle()
    .throwOnError();
  const foto = ficha?.foto_path ? (await urlsFotosSocios([ficha.foto_path])).get(ficha.foto_path) : undefined;

  return (
    <div className={`${clasesTarjeta} p-6 sm:p-8`}>
      <h1 className="titular text-3xl">{ficha ? `Hola, ${ficha.nombre}` : "Completá tu ficha"}</h1>
      <p className="mt-2 mb-6 text-suave">
        {ficha ? "Estos son tus datos en el club." : `Con estos datos ya sos parte de ${club.nombre}.`}
      </p>
      {ficha && (
        <div className="mb-6 flex items-center justify-between rounded-2xl bg-fondo p-4">
          <div>
            <p className="text-sm font-semibold">Tu categoría</p>
            <p className="text-sm text-suave">La asigna el club</p>
          </div>
          <p className={ficha.categoria ? "titular text-4xl" : "font-semibold text-suave"}>{categoria(ficha.categoria)}</p>
        </div>
      )}
      {guardada && (
        <p role="status" className="mb-6 rounded-xl bg-verde/10 px-4 py-3 text-sm font-medium text-verde">
          Tus datos quedaron guardados.
        </p>
      )}
      {/* La clave cambia al guardar, para que el formulario arranque de los datos nuevos. */}
      <Formulario key={ficha?.actualizado_en} accion={guardarMiFicha} className="grid gap-5">
        <CampoFoto forma="size-24 rounded-full object-cover">
          <Avatar
            nombre={ficha?.nombre ?? ""}
            apellido={ficha?.apellido ?? ""}
            foto={foto}
            className="size-24 text-2xl"
          />
        </CampoFoto>
        <Campo nombre="nombre" etiqueta="Nombre" defaultValue={ficha?.nombre} autoComplete="given-name" />
        <Campo nombre="apellido" etiqueta="Apellido" defaultValue={ficha?.apellido} autoComplete="family-name" />
        <Campo
          nombre="telefono"
          etiqueta="Celular"
          type="tel"
          autoComplete="tel"
          defaultValue={ficha ? mostrarTelefono(ficha.telefono) : undefined}
          ayuda="Con código de área, por ejemplo 3489 12-3456."
        />
        <Selector nombre="posicion" etiqueta="¿De qué lado jugás al pádel?" defaultValue={ficha?.posicion ?? ""}>
          <option value="">No juego o no sé</option>
          <option value="drive">Drive</option>
          <option value="reves">Revés</option>
        </Selector>
        <Aviso />
        <Enviar>Guardar</Enviar>
      </Formulario>
      <form action={salir} className="mt-4">
        <button className={`${clasesBoton.secundario} w-full`}>Salir de mi cuenta</button>
      </form>
    </div>
  );
}
