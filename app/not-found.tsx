import Link from "next/link";
import { clasesBoton } from "@/components/estilos";

export default function NoEncontrada() {
  return (
    <main className="mx-auto max-w-md p-8 text-center">
      <h1 className="titular text-3xl">Esta página no existe</h1>
      <p className="mt-3 mb-6 text-suave">El enlace puede estar mal escrito o ser viejo.</p>
      <Link href="/" className={clasesBoton.principal}>
        Ir al inicio
      </Link>
    </main>
  );
}
