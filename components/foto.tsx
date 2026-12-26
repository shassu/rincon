"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { clasesBoton } from "./estilos";

const LADO_MAXIMO = 1400;

/** Las fotos del celular pesan varios megas: se achican acá antes de subirlas. */
async function achicar(archivo: File): Promise<File> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const ctx = lienzo.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  const blob = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, "image/jpeg", 0.85));
  if (!blob) throw new Error("No se pudo convertir la foto");
  return new File([blob], "foto.jpg", { type: "image/jpeg" });
}

export function CampoFoto({
  children,
  forma,
  className = "",
}: {
  /** Lo que se ve mientras no se elija una foto nueva. */
  children: ReactNode;
  /** Clases de la foto elegida, para que ocupe el mismo lugar. */
  forma: string;
  className?: string;
}) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [vista, setVista] = useState<string>();
  const [error, setError] = useState<string>();

  useEffect(() => () => void (vista && URL.revokeObjectURL(vista)), [vista]);

  async function elegir() {
    const input = entrada.current!;
    const archivo = input.files?.[0];
    if (!archivo) return setVista(undefined);
    try {
      const chica = await achicar(archivo);
      const lista = new DataTransfer();
      lista.items.add(chica);
      input.files = lista.files;
      setError(undefined);
      setVista(URL.createObjectURL(chica));
    } catch {
      input.value = "";
      setVista(undefined);
      setError("No pudimos leer esa foto. Probá con una JPG o PNG.");
    }
  }

  return (
    <div className={className}>
      {vista ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={vista} alt="Foto elegida" className={forma} />
      ) : (
        children
      )}
      <input
        ref={entrada}
        id={id}
        type="file"
        name="foto"
        accept="image/*"
        onChange={elegir}
        className="peer sr-only"
      />
      <label
        htmlFor={id}
        className={`${clasesBoton.secundario} mt-3 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-padel`}
      >
        Elegir foto
      </label>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-rojo">
          {error}
        </p>
      )}
    </div>
  );
}
