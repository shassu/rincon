import { redirect } from "next/navigation";

// Hasta que exista la grilla del día (función 2), el panel abre en Canchas.
export default function Panel() {
  redirect("/panel/canchas");
}
