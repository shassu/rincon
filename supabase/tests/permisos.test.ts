import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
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
  db = new PGlite({ extensions: { btree_gist } });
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

describe("grilla", () => {
  let hoy: string;
  let cancha2: string;
  const dia = (n: number) => uno(`select ($1::date + $2::int)::text`, [hoy, n]);
  const CARGAR = `select cargar_turno(p_club => $1, p_tipo => $2, p_canchas => $3, p_fecha => $4, p_inicio_min => $5,
    p_fin_min => $6, p_nombre => $7, p_semanal => $8, p_saltear => $9)`;
  type Turno = Partial<{
    tipo: string; canchas: string[]; fecha: string; de: number; a: number; nombre: string; semanal: boolean; saltear: boolean;
  }>;
  const datos = (t: Turno = {}) => [
    club, t.tipo ?? "partido", t.canchas ?? [cancha], t.fecha ?? hoy, t.de ?? 1080, t.a ?? 1170, t.nombre ?? "Ana",
    t.semanal ?? false, t.saltear ?? false,
  ];
  const cargar = (t: Turno = {}) => uno<number>(CARGAR, datos(t));
  const noCarga = (t: Turno, motivo: RegExp) => falla(CARGAR, datos(t), motivo);
  const cuantas = (donde = "true") => uno<number>(`select count(*)::int from reservas where ${donde}`);

  beforeEach(async () => {
    hoy = await uno("select private.hoy($1)::text", [club]);
    cancha2 = await uno("select id from canchas where nombre = 'Pádel 2'");
    await como("encargado");
  });

  test("el encargado carga una reserva y la base le pone precio y seña", async () => {
    expect(await cargar()).toBe(1);
    expect((await db.query("select precio, sena, estado, creado_por from reservas")).rows).toEqual([
      { precio: 56000, sena: 14000, estado: "confirmada", creado_por: id.encargado },
    ]);
  });

  test("nunca dos turnos en la misma cancha y horario", async () => {
    await cargar();
    await noCarga({}, /ocupado/);
    await noCarga({ de: 1140, a: 1200 }, /ocupado/);
    await noCarga({ de: 1020, a: 1110, tipo: "clase" }, /ocupado/);
    await cargar({ de: 1170, a: 1260 }); // pegado, no se pisa
    await cargar({ canchas: [cancha2] });
    await cargar({ fecha: await dia(1) });
    // Tampoco escribiendo directo en la tabla, sin pasar por las funciones.
    await comoAdmin();
    await falla(
      `insert into reservas (club_id, cancha_id, tipo, fecha, inicio_min, fin_min) values ($1, $2, 'otro', $3, 1100, 1130)`,
      [club, cancha, hoy], /reservas_sin_superponer/,
    );
  });

  test("al cancelar se libera el horario y queda el registro", async () => {
    await cargar();
    await db.query("select cancelar_turno(id) from reservas");
    await cargar();
    expect(await cuantas("estado = 'cancelada' and cancelado_en is not null and cancelado_por is not null")).toBe(1);
    await falla("select editar_turno(id, cancha_id, fecha, 1200, 1290, null, 'x') from reservas where estado = 'cancelada'", [], /ya estaba cancelado/);
  });

  test("respeta horario, intervalo, fechas y precios cargados", async () => {
    await noCarga({ de: 450, a: 540 }, /fuera del horario/);
    await noCarga({ de: 1380, a: 1470 }, /fuera del horario/);
    await cargar({ de: 1350, a: 1440 }); // termina justo a las 24
    await noCarga({ de: 1085, a: 1175 }, /cada 30 minutos/);
    await noCarga({ de: 600, a: 600 }, /después/);
    await noCarga({ de: 600, a: 630 }, /No hay un precio/);
    await noCarga({ fecha: await dia(-1) }, /ya pasó/);
    await noCarga({ fecha: await dia(181) }, /180 días/);
    await noCarga({ nombre: " " }, /reservas_titular/);
    await comoAdmin();
    await db.query("update horarios set abierto = false where dia = extract(dow from $1::date)", [hoy]);
    await db.query("update canchas set activa = false where id = $1", [cancha2]);
    await como("encargado");
    await noCarga({}, /cerrado/);
    await noCarga({ canchas: [cancha2], fecha: await dia(1) }, /no está en uso/);
  });

  test("bloquea varias canchas de una vez, sin precio", async () => {
    await cargar({ canchas: [cancha2] });
    const torneo = { tipo: "torneo", canchas: [cancha, cancha2], de: 480, a: 1440, nombre: "Torneo" };
    await noCarga(torneo, /ocupado/);
    expect(await cuantas()).toBe(1); // o todo o nada
    expect(await cargar({ ...torneo, saltear: true })).toBe(1);
    expect(await cuantas("tipo = 'torneo' and precio is null")).toBe(1);
    await noCarga({ canchas: [cancha, cancha2], fecha: await dia(1) }, /Elegí la cancha/);
  });

  describe("turnos fijos", () => {
    test("ocupan todas las semanas y la tarea diaria agrega las que siguen", async () => {
      expect(await cargar({ semanal: true })).toBe(27);
      await noCarga({ fecha: await dia(175) }, /ocupado/);
      await comoAdmin();
      await db.query("select private.extender_turnos_fijos()");
      expect(await cuantas()).toBe(27);
      await db.query("delete from reservas where fecha > $1", [await dia(154)]);
      await db.query("update turnos_fijos set cargado_hasta = $1", [await dia(154)]);
      await db.query("select private.extender_turnos_fijos()");
      expect(await cuantas()).toBe(27);
    });

    test("si una semana está ocupada, avisa cuál o la saltea", async () => {
      const ocupada = await dia(14);
      await cargar({ fecha: ocupada });
      await db.exec("savepoint s");
      const error = await db.query(CARGAR, datos({ semanal: true })).catch((e) => e);
      await db.exec("rollback to savepoint s");
      expect(JSON.parse(error.detail)).toEqual({ ocupados: [{ cancha, fecha: ocupada }], libres: 26 });
      expect(await uno("select count(*)::int from turnos_fijos")).toBe(0);
      expect(await cargar({ semanal: true, saltear: true })).toBe(26);
    });

    test("se cancela una sola semana o todas las que siguen", async () => {
      await cargar({ semanal: true });
      const cancelar = "select cancelar_turno(id, $2) from reservas where fecha = $1";
      await db.query(cancelar, [await dia(7), false]);
      expect(await cuantas("estado = 'confirmada'")).toBe(26);
      await db.query(cancelar, [await dia(21), true]);
      expect(await cuantas("estado = 'confirmada'")).toBe(2);
      await comoAdmin();
      await db.query("update turnos_fijos set cargado_hasta = $1", [await dia(14)]);
      await db.query("select private.extender_turnos_fijos()");
      expect(await cuantas("estado = 'confirmada'")).toBe(2);
    });

    test("un precio nuevo alcanza a los fijos que vienen, no a las reservas sueltas", async () => {
      await cargar({ semanal: true });
      await cargar({ fecha: await dia(1) });
      await como("dueno");
      await db.query("update tarifas set precio = 60000 where deporte = 'padel' and duracion_min = 90");
      expect(await cuantas("precio = 60000 and sena = 15000")).toBe(26);
      expect((await db.query("select fecha::text from reservas where precio = 56000 order by fecha")).rows).toEqual([
        { fecha: hoy }, { fecha: await dia(1) },
      ]);
      await db.query("delete from tarifas where deporte = 'padel' and duracion_min = 90");
      expect(await cuantas("precio = 60000")).toBe(26);
    });
  });

  test("mover un turno recalcula el precio; cambiar la nota no", async () => {
    await cargar();
    await cargar({ canchas: [cancha2] });
    const turno = await uno("select id from reservas where cancha_id = $1", [cancha]);
    await como("dueno");
    await db.query("update tarifas set precio = 60000 where duracion_min = 90");
    await como("encargado");
    const EDITAR = "select editar_turno($1, $2, $3, $4, $5, null, 'Ana', null, 'Trae pelotas')";
    const precio = () => uno<number>("select precio from reservas where id = $1", [turno]);
    await db.query(EDITAR, [turno, cancha, hoy, 1080, 1170]);
    expect(await precio()).toBe(56000);
    await falla(EDITAR, [turno, cancha2, hoy, 1080, 1170], /ocupado/);
    await db.query(EDITAR, [turno, cancha2, hoy, 1200, 1290]);
    expect(await precio()).toBe(60000);
    await db.query(EDITAR, [turno, cancha2, hoy, 1200, 1260]);
    expect(await precio()).toBe(44000);
  });

  test("solo el equipo del club ve y toca la grilla", async () => {
    await cargar({ semanal: true });
    const turno = await uno("select id from reservas limit 1");
    await falla("insert into reservas (club_id) values ($1)", [club], /permission denied/);
    await falla("update reservas set precio = 1", [], /permission denied/);
    await falla("delete from reservas", [], /permission denied/);
    await falla("select private.extender_turnos_fijos()", [], /permission denied/);
    for (const quien of ["jugador", "ajeno"]) {
      await como(quien);
      expect((await db.query("select * from reservas")).rows).toEqual([]);
      expect((await db.query("select * from turnos_fijos")).rows).toEqual([]);
      await noCarga({ canchas: [cancha2] }, /Solo el equipo/);
      await falla("select cancelar_turno($1)", [turno], /Solo el equipo/);
      await falla("select editar_turno($1, $2, $3, 600, 690)", [turno, cancha, hoy], /Solo el equipo/);
    }
    // Ni con su propio club puede usar una cancha de otro.
    await falla(CARGAR, [otroClub, ...datos().slice(1)], /no está en uso/);
    await como(null);
    await falla("select * from reservas", [], /permission denied/);
    await falla("select cancelar_turno($1)", [turno], /permission denied/);
  });
});
