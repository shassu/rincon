import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { obtenerClub } from "@/lib/club";
import { textoSobre } from "@/lib/formato";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--fuente" });

export async function generateMetadata(): Promise<Metadata> {
  const club = await obtenerClub();
  return {
    title: { default: club.nombre, template: `%s · ${club.nombre}` },
    description: `Pádel y fútbol 5 en ${club.ciudad || club.nombre}.`,
  };
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: (await obtenerClub()).color_principal };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const club = await obtenerClub();
  const colores = {
    "--club": club.color_principal,
    "--sobre-club": textoSobre(club.color_principal),
    "--acento": club.color_acento,
    "--sobre-acento": textoSobre(club.color_acento),
  } as React.CSSProperties;
  return (
    <html lang="es-AR" className={archivo.variable} style={colores}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
