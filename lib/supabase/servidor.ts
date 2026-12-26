import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { SUPABASE_CLAVE, SUPABASE_URL } from "./entorno";
import type { Database } from "./tipos";

/** Cliente con la sesión de quien hace el pedido: la base aplica sus permisos. */
export const crearCliente = cache(async () => {
  const galletas = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_CLAVE, {
    cookies: {
      getAll: () => galletas.getAll(),
      setAll(nuevas) {
        try {
          nuevas.forEach(({ name, value, options }) => galletas.set(name, value, options));
        } catch {
          // Desde un Server Component no se pueden escribir: la sesión la renueva proxy.ts.
        }
      },
    },
  });
});
