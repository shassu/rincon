function exigir(nombre: string, valor: string | undefined): string {
  if (!valor) throw new Error(`Falta la variable ${nombre}. Mirá el archivo .env.`);
  return valor;
}

export const SUPABASE_URL = exigir("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const SUPABASE_CLAVE = exigir(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
