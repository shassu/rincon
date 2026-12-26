import type { Metadata } from "next";
import { exigirPersonal } from "@/lib/club";
import { ahoraEn, esFecha, semanaDe } from "@/lib/fechas";
import { Grilla } from "./grilla";

export const metadata: Metadata = { title: "Grilla" };

export default async function PaginaGrilla({ searchParams }: PageProps<"/panel/grilla">) {
  const [params, { club, supabase }] = await Promise.all([searchParams, exigirPersonal()]);
  const ahora = ahoraEn(club.zona_horaria);
  const fecha = esFecha(params.fecha) ? params.fecha : ahora.fecha;
  const semana = params.vista === "semana";
  const dias = semana ? semanaDe(fecha) : [fecha];

  const [{ data: canchas }, { data: horarios }, { data: tarifas }] = await Promise.all([
    supabase.from("canchas").select("*").eq("club_id", club.id).order("orden").throwOnError(),
    supabase.from("horarios").select("*").eq("club_id", club.id).throwOnError(),
    supabase.from("tarifas").select("deporte, duracion_min, cancha_id").eq("club_id", club.id).throwOnError(),
  ]);
  // La semana se mira de a una cancha.
  const cancha = semana ? (canchas.find((c) => c.id === params.cancha) ?? canchas.find((c) => c.activa) ?? canchas[0]) : null;

  let consulta = supabase
    .from("reservas")
    .select(
      "id, cancha_id, tipo, fecha, inicio_min, fin_min, nombre, telefono, nota, precio, sena, turno_fijo_id, socio:socios(id, nombre, apellido, telefono, categoria)",
    )
    .eq("club_id", club.id)
    .eq("estado", "confirmada")
    .gte("fecha", dias[0])
    .lte("fecha", dias[dias.length - 1])
    .order("inicio_min");
  if (cancha) consulta = consulta.eq("cancha_id", cancha.id);
  const { data: turnos } = await consulta.throwOnError();

  return (
    <Grilla
      clubId={club.id}
      zona={club.zona_horaria}
      intervalo={club.intervalo_inicio_min}
      ahora={ahora}
      fecha={fecha}
      dias={dias}
      canchaSemana={cancha?.id ?? null}
      canchas={canchas.map(({ id, nombre, deporte, activa }) => ({ id, nombre, deporte, activa }))}
      horarios={horarios}
      tarifas={tarifas}
      turnos={turnos}
    />
  );
}
