import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { entrar } from "@/lib/club";
import { crearCliente } from "@/lib/supabase/servidor";

const TIPOS: EmailOtpType[] = ["email", "signup", "recovery", "invite", "magiclink", "email_change"];

/** Acá vuelven los enlaces de los correos de confirmación y de contraseña. */
export async function GET(pedido: NextRequest) {
  const { searchParams } = pedido.nextUrl;
  const supabase = await crearCliente();
  const hash = searchParams.get("token_hash");
  const tipo = TIPOS.find((t) => t === searchParams.get("type"));
  const codigo = searchParams.get("code");
  const cambiaClave = tipo === "recovery" || searchParams.get("destino") === "clave";

  let entro = false;
  if (hash && tipo) {
    entro = !(await supabase.auth.verifyOtp({ type: tipo, token_hash: hash })).error;
  } else if (codigo) {
    entro = !(await supabase.auth.exchangeCodeForSession(codigo)).error;
    // El correo ya quedó confirmado, pero el enlace se abrió en otro navegador.
    if (!entro && !cambiaClave) redirect("/ingresar?aviso=confirmado");
  }
  if (!entro) redirect("/ingresar?aviso=vencido");
  if (cambiaClave) redirect("/nueva-clave");
  return entrar();
}
