const boton =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-[0.9375rem] font-semibold whitespace-nowrap transition disabled:cursor-wait disabled:opacity-60";

export const clasesBoton = {
  principal: `${boton} bg-acento text-sobre-acento hover:brightness-95 active:brightness-90`,
  secundario: `${boton} border border-linea bg-white hover:border-tinta/30`,
  discreto: `${boton} hover:bg-fondo`,
  peligro: `${boton} text-rojo hover:bg-rojo/10`,
};

export const clasesEntrada =
  "block h-12 w-full rounded-xl border border-linea bg-white px-4 [&:is(select)]:pr-10 text-base transition placeholder:text-suave/70 hover:border-tinta/30 aria-invalid:border-rojo";

export const clasesTarjeta = "rounded-3xl bg-white shadow-tarjeta";
