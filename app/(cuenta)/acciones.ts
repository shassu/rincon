"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { correo, errorBase, errorCampos, subirFoto, texto } from "@/lib/acciones";
import { entrar, obtenerClub } from "@/lib/club";
import type { Resultado } from "@/lib/resultado";
import { crearCliente } from "@/lib/supabase/servidor";
import { normalizarTelefono } from "@/lib/telefono";

const clave = z.string().min(8, "Usá al menos 8 caracteres").max(72, "Hasta 72 caracteres");

const ERRORES: Record<string, string> = {
  invalid_credentials: "El correo o la contraseña no coinciden.",
  email_not_confirmed: "Falta confirmar tu correo: abrí el enlace que te mandamos.",
  weak_password: "Esa contraseña es muy fácil de adivinar. Probá con otra.",
  same_password: "Esa ya es tu contraseña. Elegí una distinta.",
  over_email_send_rate_limit: "Ya mandamos varios correos. Esperá unos minutos y probá de nuevo.",
  over_request_rate_limit: "Demasiados intentos. Esperá unos minutos.",
};

function errorCuenta(error: { code?: string; message: string }): Resultado {
  const conocido = error.code && ERRORES[error.code];
  if (!conocido) console.error("Error de la cuenta", error);
  return { error: conocido || "No se pudo completar. Probá de nuevo en un momento." };
}

/** La dirección a la que vuelven los enlaces de los correos. */
async function sitio() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  // Vercel la carga sola: el dominio propio, o el .vercel.app si no hay uno.
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export async function ingresar(_: Resultado, datos: FormData): Promise<Resultado> {
  const leido = z
    .object({ email: correo, clave: z.string().min(1, "Escribí tu contraseña") })
    .safeParse(Object.fromEntries(datos));
  if (!leido.success) return errorCampos(leido.error);
  const supabase = await crearCliente();
  const { error } = await supabase.auth.signInWithPassword({ email: leido.data.email, password: leido.data.clave });
  if (error) return errorCuenta(error);
  return entrar();
}

export async function registrarme(_: Resultado, datos: FormData): Promise<Resultado> {
  const leido = z.object({ email: correo, clave }).safeParse(Object.fromEntries(datos));
  if (!leido.success) return errorCampos(leido.error);
  const supabase = await crearCliente();
  const { data, error } = await supabase.auth.signUp({
    email: leido.data.email,
    password: leido.data.clave,
    options: { emailRedirectTo: `${await sitio()}/auth/confirm` },
  });
  if (error) return errorCuenta(error);
  if (data.session) return entrar();
  // El mismo mensaje exista o no la cuenta, para no revelar quién es socio.
  return {
    ok: `Te mandamos un correo a ${leido.data.email}. Abrí el enlace para confirmar tu cuenta. Si ya tenías una, ingresá con tu contraseña.`,
  };
}

export async function recuperar(_: Resultado, datos: FormData): Promise<Resultado> {
  const leido = z.object({ email: correo }).safeParse(Object.fromEntries(datos));
  if (!leido.success) return errorCampos(leido.error);
  const supabase = await crearCliente();
  const { error } = await supabase.auth.resetPasswordForEmail(leido.data.email, {
    redirectTo: `${await sitio()}/auth/confirm?destino=clave`,
  });
  if (error) return errorCuenta(error);
  return { ok: "Si hay una cuenta con ese correo, ya te mandamos el enlace para cambiar la contraseña." };
}

export async function cambiarClave(_: Resultado, datos: FormData): Promise<Resultado> {
  const leido = z.object({ clave }).safeParse(Object.fromEntries(datos));
  if (!leido.success) return errorCampos(leido.error);
  const supabase = await crearCliente();
  const { error } = await supabase.auth.updateUser({ password: leido.data.clave });
  if (error) return errorCuenta(error);
  return entrar();
}

export async function salir() {
  const supabase = await crearCliente();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}

export async function guardarMiFicha(_: Resultado, datos: FormData): Promise<Resultado> {
  const leido = z
    .object({
      nombre: texto(60, "Escribí tu nombre"),
      apellido: texto(60, "Escribí tu apellido"),
      telefono: z
        .string()
        .transform(normalizarTelefono)
        .refine((t) => t !== null, "Escribilo con el código de área, por ejemplo 3489 12-3456"),
      posicion: z.enum(["drive", "reves", ""]),
    })
    .safeParse(Object.fromEntries(datos));
  if (!leido.success) return errorCampos(leido.error);
  const { nombre, apellido, telefono, posicion } = leido.data;
  const [club, supabase] = await Promise.all([obtenerClub(), crearCliente()]);

  const { data: id, error } = await supabase.rpc("guardar_mi_ficha", {
    p_club: club.id,
    p_nombre: nombre,
    p_apellido: apellido,
    p_telefono: telefono!,
    p_posicion: posicion || null,
  });
  if (error?.message.includes("socios_telefono_unico")) {
    return {
      campos: {
        telefono: "Ese teléfono ya está en la ficha de otro socio. Si es la tuya, pedile al club que le cargue tu correo.",
      },
    };
  }
  if (error?.message.includes("socios_email_unico")) {
    return { error: "Tu correo ya está en la ficha de otra cuenta. Avisale al club para que lo corrija." };
  }
  if (error) return errorBase(error);

  const foto = await subirFoto(supabase, "socios", `${club.id}/${id}`, datos.get("foto"));
  if (foto.error) return { error: `Guardamos tus datos, pero no la foto. ${foto.error}` };
  if (foto.ruta) {
    const { data: antes } = await supabase.from("socios").select("foto_path").eq("id", id).single();
    const { error: errorFoto } = await supabase.rpc("guardar_mi_foto", { p_club: club.id, p_foto_path: foto.ruta });
    if (errorFoto) return errorBase(errorFoto);
    if (antes?.foto_path) await supabase.storage.from("socios").remove([antes.foto_path]);
  }
  redirect("/mi-ficha?guardada=1");
}
