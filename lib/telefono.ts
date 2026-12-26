// Códigos de área de 3 cifras. Los demás son de 4 (Campana es 3489), salvo el 11.
const AREAS_3 = new Set(
  ("220 221 223 230 236 237 249 260 261 263 264 266 280 291 294 297 298 299 336 341 342 343 345 348 " +
    "351 353 358 362 364 370 376 379 380 381 383 385 387 388").split(" "),
);
// Empiezan igual que uno de 3 cifras (348, Escobar) pero son de 4: Zárate y Campana.
const AREAS_4 = new Set(["3487", "3489"]);

function largoArea(nacional: string): number {
  if (nacional.startsWith("11")) return 2;
  if (AREAS_4.has(nacional.slice(0, 4))) return 4;
  return AREAS_3.has(nacional.slice(0, 3)) ? 3 : 4;
}

/**
 * Pasa un celular escrito de cualquier forma a la que usa WhatsApp (+5493489123456).
 * Devuelve null si no se puede, por ejemplo cuando falta el código de área.
 */
export function normalizarTelefono(texto: string): string | null {
  const limpio = texto.trim();
  if (/[^\d\s()+.\-]/.test(limpio)) return null;
  let n = limpio.replace(/\D/g, "");
  const internacional = limpio.startsWith("+") || n.startsWith("00");
  n = n.replace(/^00/, "");
  if (internacional && !n.startsWith("54")) return /^[1-9]\d{7,14}$/.test(n) ? `+${n}` : null;

  if (internacional || (n.startsWith("54") && n.length >= 12)) n = n.slice(2);
  if (n.startsWith("9") && n.length >= 11) n = n.slice(1);
  n = n.replace(/^0/, "");
  if (n.length === 12) {
    const area = largoArea(n);
    if (n.slice(area, area + 2) === "15") n = n.slice(0, area) + n.slice(area + 2);
  }
  return /^[1-3]\d{9}$/.test(n) ? `+549${n}` : null;
}

/** "+5493489123456" a "3489 12-3456". */
export function mostrarTelefono(e164: string): string {
  const m = /^\+549(\d{10})$/.exec(e164);
  if (!m) return e164;
  const area = largoArea(m[1]);
  const numero = m[1].slice(area);
  return `${m[1].slice(0, area)} ${numero.slice(0, -4)}-${numero.slice(-4)}`;
}
