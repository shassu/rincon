import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_CLAVE, SUPABASE_URL } from "./entorno";
import type { Database } from "./tipos";

/** Para lo que tiene que pasar en el navegador: hoy, solo escuchar los cambios en vivo. */
export const crearClienteNavegador = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_CLAVE);
