import { hora, textoSobre } from "@/lib/formato";
import type { Club } from "@/lib/supabase/tipos";

export function Marca({ club, className = "" }: { club: Club; className?: string }) {
  return (
    <span className={`flex items-center gap-3 ${className}`}>
      <span
        aria-hidden
        className="titular grid size-10 shrink-0 place-items-center rounded-xl text-lg"
        style={{ background: club.color_acento, color: textoSobre(club.color_acento) }}
      >
        {club.nombre.slice(0, 1)}
      </span>
      <span className="titular text-lg leading-none">{club.nombre}</span>
    </span>
  );
}

export function Avatar({
  nombre,
  apellido,
  foto,
  className = "size-11 text-sm",
}: {
  nombre: string;
  apellido: string;
  foto?: string;
  className?: string;
}) {
  return foto ? (
    // Enlace firmado que vence: no conviene pasarlo por el optimizador de imágenes.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={foto} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />
  ) : (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-fondo font-bold text-suave ${className}`}>
      {nombre.charAt(0)}
      {apellido.charAt(0)}
    </span>
  );
}

export function Encabezado({ titulo, detalle, children }: { titulo: string; detalle?: string; children?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="titular text-3xl sm:text-4xl">{titulo}</h1>
        {detalle && <p className="mt-2 text-suave">{detalle}</p>}
      </div>
      {children}
    </header>
  );
}

export function OpcionesHora({ desde, hasta }: { desde: number; hasta: number }) {
  const horas = [];
  for (let m = desde; m <= hasta; m += 30) horas.push(m);
  return horas.map((m) => (
    <option key={m} value={m}>
      {hora(m)}
    </option>
  ));
}
