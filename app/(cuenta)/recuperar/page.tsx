import type { Metadata } from "next";
import Link from "next/link";
import { clasesTarjeta } from "@/components/estilos";
import { Aviso, Campo, Enviar, Formulario } from "@/components/formulario";
import { recuperar } from "../acciones";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function Recuperar() {
  return (
    <div className={`${clasesTarjeta} p-6 sm:p-8`}>
      <h1 className="titular text-3xl">Recuperar contraseña</h1>
      <p className="mt-2 mb-6 text-suave">Te mandamos un enlace para elegir una nueva. Abrilo en este mismo dispositivo.</p>
      <Formulario accion={recuperar} className="grid gap-5">
        <Campo nombre="email" etiqueta="Correo" type="email" autoComplete="email" />
        <Aviso />
        <Enviar>Mandame el enlace</Enviar>
      </Formulario>
      <Link href="/ingresar" className="mt-6 inline-block py-2 text-sm font-semibold underline underline-offset-4">
        Volver a ingresar
      </Link>
    </div>
  );
}
