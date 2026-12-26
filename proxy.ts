import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_CLAVE, SUPABASE_URL } from "@/lib/supabase/entorno";

const CON_CUENTA = ["/panel", "/mi-ficha", "/nueva-clave"];

/** Renueva la sesión y manda a ingresar a quien no la tiene. Los permisos los controla la base. */
export async function proxy(pedido: NextRequest) {
  let respuesta = NextResponse.next({ request: pedido });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_CLAVE, {
    cookies: {
      getAll: () => pedido.cookies.getAll(),
      setAll(nuevas, encabezados) {
        nuevas.forEach(({ name, value }) => pedido.cookies.set(name, value));
        respuesta = NextResponse.next({ request: pedido });
        nuevas.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
        Object.entries(encabezados).forEach(([k, v]) => respuesta.headers.set(k, v));
      },
    },
  });

  // Nada entre crear el cliente y getClaims: ahí se renueva la sesión.
  const { data } = await supabase.auth.getClaims();

  const ruta = pedido.nextUrl.pathname;
  if (!data?.claims && CON_CUENTA.some((r) => ruta === r || ruta.startsWith(`${r}/`))) {
    const destino = pedido.nextUrl.clone();
    destino.pathname = "/ingresar";
    destino.search = "";
    return NextResponse.redirect(destino);
  }
  return respuesta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
