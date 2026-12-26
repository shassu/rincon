"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/navegador";

/** Vuelve a pedir la grilla cada vez que cambia una reserva del club. Devuelve si está conectada. */
export function useEnVivo(clubId: string): boolean {
  const router = useRouter();
  const [conectada, setConectada] = useState(false);

  useEffect(() => {
    const supabase = crearClienteNavegador();
    let cerrado = false;
    let espera: ReturnType<typeof setTimeout>;
    // Un turno fijo trae muchos avisos juntos: alcanza con pedir una vez.
    const actualizar = () => {
      clearTimeout(espera);
      espera = setTimeout(() => router.refresh(), 250);
    };
    const alVolver = () => document.visibilityState === "visible" && actualizar();
    document.addEventListener("visibilitychange", alVolver);

    let huboCorte = false;
    // Primero la sesión: sin ella la base no manda nada, porque no sabe quién escucha.
    supabase.realtime.setAuth().then(() => {
      if (cerrado) return;
      supabase
        .channel(`grilla-${clubId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "reservas", filter: `club_id=eq.${clubId}` },
          actualizar,
        )
        .subscribe((estado) => {
          if (cerrado) return;
          const lista = estado === "SUBSCRIBED";
          setConectada(lista);
          if (lista && huboCorte) actualizar();
          huboCorte = !lista;
        });
    });

    return () => {
      cerrado = true;
      clearTimeout(espera);
      document.removeEventListener("visibilitychange", alVolver);
      supabase.removeAllChannels();
    };
  }, [clubId, router]);

  return conectada;
}
