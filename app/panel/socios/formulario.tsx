import Link from "next/link";
import { clasesBoton, clasesTarjeta } from "@/components/estilos";
import { Aviso, Campo, Enviar, Formulario, Interruptor, Selector } from "@/components/formulario";
import { CampoFoto } from "@/components/foto";
import { Avatar } from "@/components/varios";
import { CATEGORIAS, categoria } from "@/lib/formato";
import type { Socio } from "@/lib/supabase/tipos";
import { mostrarTelefono } from "@/lib/telefono";
import { guardarSocio } from "./acciones";

export function FormularioSocio({ socio, foto }: { socio?: Socio; foto?: string }) {
  return (
    <Formulario
      accion={guardarSocio.bind(null, socio?.id ?? null)}
      className={`${clasesTarjeta} grid gap-5 p-6 sm:grid-cols-2 sm:p-8`}
    >
      <CampoFoto forma="size-28 rounded-full object-cover" className="sm:col-span-2">
        <Avatar
          nombre={socio?.nombre ?? ""}
          apellido={socio?.apellido ?? ""}
          foto={foto}
          className="size-28 text-3xl"
        />
      </CampoFoto>
      <Campo nombre="nombre" etiqueta="Nombre" defaultValue={socio?.nombre} />
      <Campo nombre="apellido" etiqueta="Apellido" defaultValue={socio?.apellido} />
      <Campo
        nombre="telefono"
        etiqueta="Celular"
        type="tel"
        defaultValue={socio ? mostrarTelefono(socio.telefono) : undefined}
        ayuda="Con código de área."
      />
      <Campo
        nombre="email"
        etiqueta="Correo (opcional)"
        type="email"
        defaultValue={socio?.email ?? ""}
        ayuda="Con este correo se une a su ficha al crear la cuenta."
      />
      <Selector nombre="categoria" etiqueta="Categoría de pádel" defaultValue={socio?.categoria ?? ""}>
        <option value="">Sin categoría</option>
        {CATEGORIAS.map((c) => (
          <option key={c} value={c}>
            {categoria(c)}
          </option>
        ))}
      </Selector>
      <Selector nombre="posicion" etiqueta="Posición" defaultValue={socio?.posicion ?? ""}>
        <option value="">Sin definir</option>
        <option value="drive">Drive</option>
        <option value="reves">Revés</option>
      </Selector>
      <div className="sm:col-span-2">
        {socio ? (
          <Interruptor
            nombre="activo"
            etiqueta="Socio activo"
            ayuda="Si lo apagás queda dado de baja, pero su ficha no se borra."
            marcado={socio.activo}
          />
        ) : (
          <input type="hidden" name="activo" value="on" />
        )}
      </div>
      <div className="grid gap-4 sm:col-span-2">
        <Aviso />
        <div className="flex gap-3">
          <Enviar>Guardar</Enviar>
          <Link href="/panel/socios" className={clasesBoton.secundario}>
            Cancelar
          </Link>
        </div>
      </div>
    </Formulario>
  );
}
