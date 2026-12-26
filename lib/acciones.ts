import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { crearCliente } from "./supabase/servidor";
import type { Resultado } from "./resultado";

type ErrorBase = { code?: string; message: string; hint?: string | null };

const DUPLICADOS: Record<string, Resultado> = {
  socios_telefono_unico: { campos: { telefono: "Ya hay un socio con ese teléfono (fijate también entre los dados de baja)" } },
  socios_email_unico: { campos: { email: "Ya hay un socio con ese correo (fijate también entre los dados de baja)" } },
  canchas_club_id_nombre_key: { campos: { nombre: "Ya hay una cancha con ese nombre" } },
  personal_club_id_email_key: { campos: { email: "Esa persona ya está en el equipo" } },
};

/** Traduce un error de la base a algo que se pueda leer en la pantalla. */
export function errorBase(error: ErrorBase): Resultado {
  if (error.code === "23505") {
    const conocido = Object.entries(DUPLICADOS).find(([nombre]) => error.message.includes(nombre));
    if (conocido) return conocido[1];
  }
  if (error.hint === "ultimo_dueno") return { error: "El club no puede quedarse sin dueño." };
  if (error.hint === "tarifa_superpuesta") {
    return { error: "Ya hay otro precio para esa duración que se pisa con esos días y horarios." };
  }
  // Reglas de la grilla: el mensaje de la base ya está escrito para la pantalla.
  if (error.hint === "turno") return { error: error.message };
  // PGRST116: no se tocó ninguna fila, porque los permisos no lo dejan o ya no existe.
  if (error.code === "42501" || error.code === "PGRST116") return { error: "No tenés permiso para hacer eso." };
  console.error("Error de la base", error);
  return { error: "No se pudo guardar. Probá de nuevo en un momento." };
}

export function errorCampos(error: z.ZodError): Resultado {
  const campos: Record<string, string> = {};
  for (const { path, message } of error.issues) campos[String(path[0])] ??= message;
  return { campos };
}

export const texto = (max: number, falta: string) =>
  z.string().trim().min(1, falta).max(max, `Hasta ${max} caracteres`);
export const opcional = (max: number) => z.string().trim().max(max, `Hasta ${max} caracteres`);
export const correo = z.string().trim().toLowerCase().pipe(z.email("Revisá el correo"));

const TIPOS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Sube la foto si el formulario trae una. Devuelve la ruta nueva, o null si no vino ninguna. */
export async function subirFoto(
  supabase: Awaited<ReturnType<typeof crearCliente>>,
  deposito: "canchas" | "socios",
  carpeta: string,
  archivo: FormDataEntryValue | null,
): Promise<{ ruta: string | null; error?: string }> {
  if (!(archivo instanceof File) || archivo.size === 0) return { ruta: null };
  const extension = TIPOS[archivo.type];
  if (!extension) return { ruta: null, error: "La foto tiene que ser JPG, PNG o WebP" };
  const ruta = `${carpeta}/${randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(deposito).upload(ruta, archivo, { contentType: archivo.type });
  if (error) {
    console.error("Error al subir la foto", error);
    return { ruta: null, error: "No se pudo subir la foto. Probá de nuevo." };
  }
  return { ruta };
}
