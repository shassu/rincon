import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";

const raiz = join(__dirname, "..");
let db: PGlite;
let club: string;
let otroClub: string;
let cancha: string;
const id: Record<string, string> = {};

async function uno<T = string>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query<Record<string, T>>(sql, params);
  return Object.values(rows[0] ?? {})[0] as T;
}

/** Corre lo que sigue como lo haría la app con la sesión de esa persona. */
async function como(quien: string | null) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [quien ? id[quien] : ""]);
  await db.exec(`set local role ${quien ? "authenticated" : "anon"}`);
}
const comoAdmin = () => db.exec("reset role");

/** Espera un error sin perder la transacción de la prueba. */
async function falla(sql: string, params: unknown[], motivo: RegExp) {
  await db.exec("savepoint s");
  await expect(db.query(sql, params)).rejects.toThrow(motivo);
  await db.exec("rollback to savepoint s");
}

const socio = (club: string, nombre: string, tel: string, email: string | null = null) =>
  uno("insert into socios (club_id, nombre, apellido, telefono, email) values ($1, $2, 'Prueba', $3, $4) returning id", [
    club, nombre, tel, email,
  ]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(join(__dirname, "entorno.sql"), "utf8"));
  for (const archivo of readdirSync(join(raiz, "migrations")).sort()) {
    await db.exec(readFileSync(join(raiz, "migrations", archivo), "utf8"));
  }
  club = await uno("select id from clubes where slug = 'rincon-campana'");
  otroClub = await uno("insert into clubes (slug, nombre) values ('otro', 'Otro') returning id");
  cancha = await uno("select id from canchas where nombre = 'Pádel 1'");
  for (const quien of ["dueno", "encargado", "jugador", "ajeno", "sinconfirmar"]) {
    id[quien] = await uno("insert into auth.users (email, email_confirmed_at) values ($1, $2) returning id", [
      `${quien}@x.com`, quien === "sinconfirmar" ? null : new Date(),
    ]);
  }
  await db.query(
    `insert into personal (club_id, user_id, email, nombre, rol) values
     ($1, $3, 'dueno@x.com', 'D', 'dueno'), ($1, $4, 'encargado@x.com', 'E', 'encargado'),
     ($2, $5, 'ajeno@x.com', 'A', 'dueno')`,
    [club, otroClub, id.dueno, id.encargado, id.ajeno],
  );
});
beforeEach(() => db.exec("begin"));
afterEach(() => db.exec("rollback"));

describe("datos del PRD", () => {
  test("6 canchas de pádel, 2 de fútbol, todos los días de 8 a 24", async () => {
    expect(await uno("select count(*)::int from canchas where deporte = 'padel' and techada")).toBe(6);
    expect(await uno("select count(*)::int from canchas where deporte = 'futbol5'")).toBe(2);
    expect(await uno("select count(*)::int from horarios where abierto and abre_min = 480 and cierra_min = 1440")).toBe(7);
  });

  test.each([
    ["Pádel 1", 60, 44000, 11000],
    ["Pádel 1", 90, 56000, 14000],
    ["Pádel 1", 120, 70000, 17500],
    ["Fútbol 1", 60, 50000, 17500],
  ])("%s, %i minutos", async (nombre, duracion, precio, sena) => {
    await como(null);
    const { rows } = await db.query(
      "select precio, sena from cotizar((select id from canchas where nombre = $1), '2027-01-06 18:00-03', $2)",
      [nombre, duracion],
    );
    expect(rows).toEqual([{ precio, sena }]);
  });

  test("sin tarifa no hay precio", async () => {
    expect((await db.query("select * from cotizar($1, now(), 150)", [cancha])).rows).toEqual([]);
  });
});

describe("tarifas", () => {
  const precio = (cuando: string) => uno<number>("select precio from cotizar($1, $2, 90)", [cancha, cuando]);
  const especial = (canchaId: string | null, dias: string, desde: number, hasta: number, valor: number) =>
    [
      `insert into tarifas (club_id, deporte, duracion_min, precio, sena_pct, cancha_id, dias, desde_min, hasta_min)
       values ($1, 'padel', 90, $2, 25, $3, $4::smallint[], $5, $6)`,
      [club, valor, canchaId, dias, desde, hasta],
    ] as [string, unknown[]];

  test("la franja especial le gana a la de siempre, en hora de Argentina", async () => {
    await db.query(...especial(null, "{1,2,3,4,5}", 780, 960, 40000));
    expect(await precio("2027-01-06 13:00-03")).toBe(40000); // miércoles
    expect(await precio("2027-01-06 15:59-03")).toBe(40000);
    expect(await precio("2027-01-06 16:00-03")).toBe(56000);
    expect(await precio("2027-01-09 13:00-03")).toBe(56000); // sábado
    expect(await precio("2027-01-10 00:30Z")).toBe(56000); // sábado 21:30 acá
  });

  test("la de la cancha puntual le gana a la general", async () => {
    await db.query(...especial(null, "{1,2,3,4,5}", 780, 960, 40000));
    await db.query(...especial(cancha, "{0,1,2,3,4,5,6}", 0, 1440, 60000));
    expect(await precio("2027-01-06 13:00-03")).toBe(60000);
  });

  test("no se pueden pisar entre sí", async () => {
    await db.query(...especial(null, "{1,2}", 780, 960, 40000));
    await db.query(...especial(null, "{1,2}", 960, 1020, 41000));
    await falla(...especial(null, "{2,3}", 900, 1000, 42000), /Ya hay un precio/);
    await falla(...especial(null, "{0,1,2,3,4,5,6}", 0, 1440, 1), /Ya hay un precio/);
  });

  test("no acepta una cancha de otro deporte", async () => {
    const futbol = await uno("select id from canchas where nombre = 'Fútbol 1'");
    await falla(...especial(futbol, "{1}", 780, 960, 40000), /foreign key/);
  });
});

describe("visitante sin cuenta", () => {
  test("ve lo público, no los socios ni el equipo", async () => {
    await comoAdmin();
    await db.query("update canchas set activa = false where id = $1", [cancha]);
    await como(null);
    expect(await uno("select count(*)::int from canchas")).toBe(7);
    expect(await uno("select count(*)::int from tarifas")).toBe(4);
    await falla("select * from socios", [], /permission denied/);
    await falla("select * from personal", [], /permission denied/);
    await falla("select vincular_cuenta()", [], /permission denied/);
    await falla("update clubes set nombre = 'x'", [], /permission denied/);
  });
});

describe("jugador", () => {
  beforeEach(async () => {
    await socio(club, "Vecino", "+5493489000001");
  });

  test("crea su ficha y ve solo la suya", async () => {
    await como("jugador");
    const mia = await uno("select guardar_mi_ficha($1, 'Ana', 'Paz', '+5493489000002', 'reves')", [club]);
    expect((await db.query("select id, email, categoria from socios")).rows).toEqual([
      { id: mia, email: "jugador@x.com", categoria: null },
    ]);
    expect(await uno("select guardar_mi_ficha($1, 'Ana', 'Paz', '+5493489000003', 'drive')", [club])).toBe(mia);
    await falla("select guardar_mi_ficha($1, 'Ana', 'Paz', '+5493489000001', 'drive')", [club], /socios_telefono_unico/);
  });

  test("no puede cambiarse la categoría ni ver al equipo", async () => {
    await como("jugador");
    await uno("select guardar_mi_ficha($1, 'Ana', 'Paz', '+5493489000002', 'reves')", [club]);
    expect((await db.query("update socios set categoria = 1 returning id")).rows).toEqual([]);
    await falla("insert into socios (club_id, nombre, apellido, telefono) values ($1, 'a', 'b', '+5493489000009')", [club], /row-level security/);
    expect((await db.query("select * from personal")).rows).toEqual([]);
    await falla("insert into personal (club_id, email, nombre, rol) values ($1, 'jugador@x.com', 'J', 'dueno')", [club], /row-level security/);
  });

  test("se une a la ficha que ya le cargó el club, con su categoría", async () => {
    await comoAdmin();
    const ficha = await socio(club, "Ana", "+5493489000002", "jugador@x.com");
    await db.query("update socios set categoria = 5 where id = $1", [ficha]);
    await como("jugador");
    await db.query("select vincular_cuenta()");
    expect((await db.query("select id, categoria from socios")).rows).toEqual([{ id: ficha, categoria: 5 }]);
  });

  test("con el correo sin confirmar no se une a nada", async () => {
    await comoAdmin();
    await socio(club, "Ana", "+5493489000002", "sinconfirmar@x.com");
    await db.query("insert into personal (club_id, email, nombre, rol) values ($1, 'sinconfirmar@x.com', 'S', 'dueno')", [club]);
    await como("sinconfirmar");
    await db.query("select vincular_cuenta()");
    expect((await db.query("select * from socios")).rows).toEqual([]);
    expect((await db.query("select * from personal")).rows).toEqual([]);
    await falla("select guardar_mi_ficha($1, 'A', 'B', '+5493489000005', null)", [club], /correo confirmado/);
  });

  test("sube fotos solo a su carpeta", async () => {
    const vecino = await uno("select id from socios where nombre = 'Vecino'");
    await como("jugador");
    const mia = await uno("select guardar_mi_ficha($1, 'Ana', 'Paz', '+5493489000002', 'reves')", [club]);
    const subir = "insert into storage.objects (bucket_id, name) values ($1, $2)";
    await db.query(subir, ["socios", `${club}/${mia}/a.jpg`]);
    await db.query("select guardar_mi_foto($1, $2)", [club, `${club}/${mia}/a.jpg`]);
    await falla(subir, ["socios", `${club}/${vecino}/a.jpg`], /row-level security/);
    await falla(subir, ["canchas", `${club}/a.jpg`], /row-level security/);
    await falla("select guardar_mi_foto($1, $2)", [club, `${club}/${vecino}/a.jpg`], /check constraint/);
  });
});

describe("encargado", () => {
  test("maneja socios pero no configura el club ni borra", async () => {
    await como("encargado");
    const nuevo = await socio(club, "Luis", "+5493489000002");
    expect(await uno("update socios set categoria = 6 where id = $1 returning categoria", [nuevo])).toBe(6);
    await falla("delete from socios", [], /permission denied/);
    await falla("update socios set user_id = $1", [id.encargado], /permission denied/);
    expect((await db.query("update tarifas set precio = 1 returning id")).rows).toEqual([]);
    expect((await db.query("update canchas set activa = false returning id")).rows).toEqual([]);
    expect((await db.query("update clubes set nombre = 'x' returning id")).rows).toEqual([]);
    expect((await db.query("update personal set rol = 'dueno' returning id")).rows).toEqual([]);
    await falla("insert into tarifas (club_id, deporte, duracion_min, precio, sena_pct) values ($1, 'padel', 30, 1, 1)", [club], /row-level security/);
  });
});

describe("dueño", () => {
  test("configura su club e invita al equipo", async () => {
    await como("dueno");
    expect((await db.query("update tarifas set precio = precio + 1 returning id")).rows).toHaveLength(4);
    await db.query("insert into personal (club_id, email, nombre, rol) values ($1, 'jugador@x.com', 'J', 'encargado')", [club]);
    await como("jugador");
    expect((await db.query("select * from socios")).rows).toEqual([]);
    await db.query("select vincular_cuenta()");
    expect(await uno("select rol from personal where user_id = $1", [id.jugador])).toBe("encargado");
  });

  test("no puede dejar el club sin dueño", async () => {
    await como("dueno");
    await falla("delete from personal where rol = 'dueno'", [], /sin dueño/);
    await falla("update personal set rol = 'encargado' where rol = 'dueno'", [], /sin dueño/);
    await db.query("delete from personal where rol = 'encargado'");
  });

  test("no toca nada de otro club", async () => {
    await comoAdmin();
    await socio(club, "Luis", "+5493489000002");
    await como("ajeno");
    expect((await db.query("select * from socios")).rows).toEqual([]);
    expect((await db.query("update tarifas set precio = 1 returning id")).rows).toEqual([]);
    expect((await db.query("update horarios set abierto = false returning dia")).rows).toEqual([]);
    expect(await uno("select count(*)::int from personal")).toBe(1);
    await falla("insert into canchas (club_id, nombre, deporte) values ($1, 'x', 'padel')", [club], /row-level security/);
    await falla("insert into personal (club_id, email, nombre, rol) values ($1, 'a@x.com', 'A', 'dueno')", [club], /row-level security/);
    await falla("insert into storage.objects (bucket_id, name) values ('canchas', $1)", [`${club}/a.jpg`], /row-level security/);
  });
});
