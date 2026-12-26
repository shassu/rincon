import Link from "next/link";
import { DibujoCancha } from "@/components/cancha";
import { clasesBoton, clasesTarjeta } from "@/components/estilos";
import { Aviso, Campo, Enviar, Formulario, Interruptor, Selector } from "@/components/formulario";
import { CampoFoto } from "@/components/foto";
import { urlFotoCancha } from "@/lib/club";
import type { Cancha } from "@/lib/supabase/tipos";
import { guardarCancha } from "./acciones";

const FORMA_FOTO = "h-52 w-full rounded-2xl object-cover";

export function FormularioCancha({ cancha }: { cancha?: Cancha }) {
  const foto = urlFotoCancha(cancha?.foto_path ?? null);
  return (
    <Formulario
      accion={guardarCancha.bind(null, cancha?.id ?? null)}
      className={`${clasesTarjeta} grid max-w-xl gap-5 p-6 sm:p-8`}
    >
      <CampoFoto forma={FORMA_FOTO}>
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" className={FORMA_FOTO} />
        ) : (
          <DibujoCancha deporte={cancha?.deporte ?? "padel"} className={FORMA_FOTO} />
        )}
      </CampoFoto>
      <Campo nombre="nombre" etiqueta="Nombre" defaultValue={cancha?.nombre} />
      {!cancha && (
        <Selector nombre="deporte" etiqueta="Deporte" ayuda="Después no se puede cambiar.">
          <option value="padel">Pádel</option>
          <option value="futbol5">Fútbol 5</option>
        </Selector>
      )}
      <Interruptor nombre="techada" etiqueta="Techada" marcado={cancha?.techada ?? false} />
      <Interruptor
        nombre="activa"
        etiqueta="En uso"
        ayuda="Apagalo si está en arreglo: los jugadores dejan de verla."
        marcado={cancha?.activa ?? true}
      />
      <Aviso />
      <div className="flex gap-3">
        <Enviar>Guardar</Enviar>
        <Link href="/panel/canchas" className={clasesBoton.secundario}>
          Cancelar
        </Link>
      </div>
    </Formulario>
  );
}
