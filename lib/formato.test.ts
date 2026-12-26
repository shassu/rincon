import { describe, expect, test } from "vitest";
import { celdaCsv, hora, pesos, textoDias, textoSobre } from "./formato";
import { mostrarTelefono, normalizarTelefono } from "./telefono";

describe("teléfonos", () => {
  test.each([
    ["3489 12-3456", "+5493489123456"],
    ["03489 15 123456", "+5493489123456"],
    ["3489 15 12-3456", "+5493489123456"],
    ["+54 9 3489 123456", "+5493489123456"],
    ["+54 3489 123456", "+5493489123456"],
    ["5493489123456", "+5493489123456"],
    ["93489123456", "+5493489123456"],
    ["011 15-2345-6789", "+5491123456789"],
    ["11 2345 6789", "+5491123456789"],
    ["(0351) 15 512-3456", "+5493515123456"],
    ["0348 15 4123456", "+5493484123456"],
    ["+598 99 123 456", "+59899123456"],
  ])("%s", (texto, esperado) => expect(normalizarTelefono(texto)).toBe(esperado));

  test.each(["", "123456", "15 123456", "3489 12345", "hola", "3489 123456 int 2"])("rechaza «%s»", (texto) =>
    expect(normalizarTelefono(texto)).toBeNull(),
  );

  test.each([
    ["+5493489123456", "3489 12-3456"],
    ["+5491123456789", "11 2345-6789"],
    ["+5493515123456", "351 512-3456"],
    ["+59899123456", "+59899123456"],
  ])("muestra %s", (tel, texto) => {
    expect(mostrarTelefono(tel)).toBe(texto);
    expect(normalizarTelefono(texto)).toBe(tel);
  });
});

test("pesos y horas", () => {
  expect(pesos(56000)).toBe("$56.000");
  expect([hora(480), hora(810), hora(1440)]).toEqual(["08:00", "13:30", "24:00"]);
});

test.each([
  [[0, 1, 2, 3, 4, 5, 6], "Todos los días"],
  [[1, 2, 3, 4, 5], "Lunes a viernes"],
  [[0, 6], "Sábado y domingo"],
  [[5, 1, 3], "Lunes, miércoles y viernes"],
  [[2], "Martes"],
])("días %j", (dias, texto) => expect(textoDias(dias)).toBe(texto));

test("el texto se lee sobre el color del club", () => {
  expect(textoSobre("#D8F23C")).toBe("#0b0d10");
  expect(textoSobre("#0B0D10")).toBe("#ffffff");
  expect(textoSobre("#1F5BFF")).toBe("#ffffff");
});

test("el CSV no ejecuta fórmulas ni rompe columnas", () => {
  expect(celdaCsv("=1+1")).toBe("'=1+1");
  expect(celdaCsv('Paz; "Ana"')).toBe('"Paz; ""Ana"""');
});
