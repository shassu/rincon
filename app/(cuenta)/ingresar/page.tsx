import type { Metadata } from "next";
import Link from "next/link";
import { clasesTarjeta } from "@/components/estilos";
import { Aviso, Campo, Enviar, Formulario } from "@/components/formulario";
import { ingresar } from "../acciones";

export const metadata: Metadata = { title: "Ingresar" };

const AVISOS: Record<string, string> = {
  confirmado: "Tu correo quedó confirmado. Ingresá con tu contraseña.",
  vencido: "Ese enlace ya se usó o venció. Si ya confirmaste tu correo, ingresá con tu contraseña.",
};

export default async function Ingresar({ searchParams }: PageProps<"/ingresar">) {
  const { aviso } = await searchParams;
  const mensaje = typeof aviso === "string" ? AVISOS[aviso] : undefined;
  return (
    <div className={`${clasesTarjeta} p-6 sm:p-8`}>
      <h1 className="titular mb-6 text-3xl">Ingresar</h1>
      {mensaje && <p className="mb-5 rounded-xl bg-padel/10 px-4 py-3 text-sm font-medium">{mensaje}</p>}
      <Formulario accion={ingresar} className="grid gap-5">
        <Campo nombre="email" etiqueta="Correo" type="email" autoComplete="email" />
        <Campo nombre="clave" etiqueta="Contraseña" type="password" autoComplete="current-password" />
        <Aviso />
        <Enviar>Ingresar</Enviar>
      </Formulario>
      <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm font-semibold">
        <Link href="/registrarme" className="py-2 underline underline-offset-4">
          Crear una cuenta
        </Link>
        <Link href="/recuperar" className="py-2 underline underline-offset-4">
          Olvidé mi contraseña
        </Link>
      </div>
    </div>
  );
}
