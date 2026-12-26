import Link from "next/link";
import { Marca } from "@/components/varios";
import { obtenerClub } from "@/lib/club";

export default async function LayoutCuenta({ children }: { children: React.ReactNode }) {
  const club = await obtenerClub();
  return (
    <>
      <header className="bg-club p-5 pb-28 text-sobre-club">
        <Link href="/" className="mx-auto block w-fit rounded-xl">
          <Marca club={club} />
        </Link>
      </header>
      <main className="mx-auto -mt-20 max-w-md px-4 pb-16">{children}</main>
    </>
  );
}
