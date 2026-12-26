import { salir } from "@/app/(cuenta)/acciones";
import { Navegacion, type Seccion } from "@/components/navegacion";
import { Marca } from "@/components/varios";
import { exigirPersonal } from "@/lib/club";
import { ROLES } from "@/lib/formato";

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const { club, personal } = await exigirPersonal();
  const secciones: Seccion[] = [
    { ruta: "/panel/grilla", nombre: "Grilla", icono: "grilla" },
    { ruta: "/panel/canchas", nombre: "Canchas", icono: "canchas" },
    { ruta: "/panel/socios", nombre: "Socios", icono: "socios" },
  ];
  if (personal.rol === "dueno") {
    secciones.push({ ruta: "/panel/configuracion", nombre: "Configuración", icono: "configuracion" });
  }
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[16rem_1fr]">
      <aside className="bg-club text-sobre-club lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-5">
        <div className="flex items-center justify-between p-4 lg:mb-8 lg:p-0">
          <Marca club={club} />
          <form action={salir} className="lg:hidden">
            <button className="min-h-11 px-2 text-sm font-semibold">Salir</button>
          </form>
        </div>
        <Navegacion secciones={secciones} />
        <div className="mt-auto hidden items-center justify-between gap-2 border-t border-sobre-club/15 pt-4 lg:flex">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{personal.nombre}</p>
            <p className="text-sm text-sobre-club/70">{ROLES[personal.rol]}</p>
          </div>
          <form action={salir}>
            <button className="min-h-11 cursor-pointer rounded-lg px-3 text-sm font-semibold hover:bg-sobre-club/10">
              Salir
            </button>
          </form>
        </div>
      </aside>
      <main className="mx-auto w-full min-w-0 max-w-6xl px-4 pt-6 pb-28 sm:px-8 lg:py-10">{children}</main>
    </div>
  );
}
