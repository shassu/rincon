import { Pestanas } from "@/components/navegacion";
import { Encabezado } from "@/components/varios";
import { exigirDueno } from "@/lib/club";

export default async function LayoutConfiguracion({ children }: { children: React.ReactNode }) {
  await exigirDueno();
  return (
    <>
      <Encabezado titulo="Configuración" />
      <Pestanas
        opciones={[
          { ruta: "/panel/configuracion", nombre: "El club" },
          { ruta: "/panel/configuracion/horarios", nombre: "Horarios" },
          { ruta: "/panel/configuracion/precios", nombre: "Precios" },
          { ruta: "/panel/configuracion/equipo", nombre: "Equipo" },
        ]}
      />
      {children}
    </>
  );
}
