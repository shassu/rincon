import type { Metadata } from "next";
import Link from "next/link";
import { clasesTarjeta } from "@/components/estilos";
import { Aviso, Campo, Enviar, Formulario } from "@/components/formulario";
import { registrarme } from "../acciones";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function Registrarme() {
  return (
    <div className={`${clasesTarjeta} p-6 sm:p-8`}>
      <h1 className="titular mb-6 text-3xl">Crear mi cuenta</h1>
      <Formulario accion={registrarme} className="grid gap-5">
        <Campo
          nombre="email"
          etiqueta="Correo"
          type="email"
          autoComplete="email"
          ayuda="Si el club ya te tiene cargado, usá el mismo correo que le diste."
        />
        <Campo
          nombre="clave"
          etiqueta="Contraseña"
          type="password"
          autoComplete="new-password"
          ayuda="Al menos 8 caracteres."
        />
        <Aviso />
        <Enviar>Crear mi cuenta</Enviar>
      </Formulario>
      <p className="mt-6 text-sm">
        ¿Ya tenés cuenta?{" "}
        <Link href="/ingresar" className="font-semibold underline underline-offset-4">
          Ingresar
        </Link>
      </p>
    </div>
  );
}
