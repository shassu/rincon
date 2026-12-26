import { notFound } from "next/navigation";
import { z } from "zod";

/** Un id que viene en la dirección: si no tiene forma de id, la página no existe. */
export async function leerId(params: Promise<{ id: string }>) {
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  return id;
}
