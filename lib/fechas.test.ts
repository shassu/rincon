import { expect, test } from "vitest";
import { ahoraEn, diaSemana, esFecha, fechaCorta, fechaLarga, rangoSemana, semanaDe, sumarDias } from "./fechas";

test("reconoce fechas que existen", () => {
  expect(esFecha("2026-12-26")).toBe(true);
  for (const mala of ["2026-02-30", "2026-13-01", "26/12/2026", "", undefined, ["2026-12-26"]]) expect(esFecha(mala)).toBe(false);
});

test("suma días entre meses y años", () => {
  expect(sumarDias("2026-12-26", 7)).toBe("2027-01-02");
  expect(sumarDias("2027-03-01", -1)).toBe("2027-02-28");
});

test("la semana va de lunes a domingo", () => {
  expect(diaSemana("2026-12-27")).toBe(0);
  const semana = semanaDe("2026-12-27");
  expect([semana[0], semana[6]]).toEqual(["2026-12-21", "2026-12-27"]);
  expect(semanaDe("2026-12-28")[0]).toBe("2026-12-28");
  expect(rangoSemana(semana)).toBe("21 al 27 de diciembre");
  expect(rangoSemana(semanaDe("2026-12-28"))).toBe("28 de diciembre al 3 de enero");
});

test("la hora es la del club, no la del servidor", () => {
  const zona = "America/Argentina/Buenos_Aires";
  expect(ahoraEn(zona, new Date("2026-12-27T01:30:00Z"))).toEqual({ fecha: "2026-12-26", min: 1350 });
  expect(ahoraEn(zona, new Date("2026-12-27T03:00:00Z"))).toEqual({ fecha: "2026-12-27", min: 0 });
});

test("fechas para leer", () => {
  expect(fechaLarga("2026-12-26")).toBe("Sábado 26 de diciembre");
  expect(fechaCorta("2027-01-06")).toBe("mié 6/1");
});
