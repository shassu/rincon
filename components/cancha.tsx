import type { Deporte } from "@/lib/supabase/tipos";

/** La cancha vista de arriba, con sus líneas a escala. Se usa mientras no haya foto. */
export function DibujoCancha({ deporte, className = "" }: { deporte: Deporte; className?: string }) {
  const linea = { fill: "none", stroke: "#fff", strokeWidth: 0.09, strokeOpacity: 0.9 };
  if (deporte === "padel") {
    // 20 x 10 m; línea de saque a 6,95 m de la red.
    return (
      <svg viewBox="-3 -2 26 14" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
        <rect x="-10" y="-10" width="46" height="34" fill="#1746c9" />
        <rect width="20" height="10" fill="#1f5bff" />
        <path d="M3.05 0V10M16.95 0V10M3.05 5H16.95" {...linea} />
        <rect width="20" height="10" {...linea} strokeWidth={0.22} strokeOpacity={0.45} />
        <path d="M10 -.3V10.3" stroke="#fff" strokeWidth="0.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="-3 -2 26 14" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect x="-10" y="-10" width="46" height="34" fill="#12693d" />
      {[0, 4, 8, 12, 16].map((x) => (
        <rect key={x} x={x} width="2" height="10" fill="#fff" fillOpacity="0.05" />
      ))}
      <rect width="20" height="10" {...linea} />
      <path d="M10 0V10M0 2A3 3 0 0 1 0 8M20 2A3 3 0 0 0 20 8" {...linea} />
      <circle cx="10" cy="5" r="1.6" {...linea} />
    </svg>
  );
}
