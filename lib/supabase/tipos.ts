// Tipos de la base, escritos a mano a partir de las migraciones: si cambia una, actualizarlos acá.
type Tabla<Row, Insert, Generadas extends string = never, Relaciones extends unknown[] = []> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Omit<Row, Generadas>>;
  Relationships: Relaciones;
};

export type Deporte = "padel" | "futbol5";
export type Posicion = "drive" | "reves";
export type Rol = "dueno" | "encargado";
export type TipoTurno = "partido" | "clase" | "torneo" | "otro";
export type EstadoReserva = "confirmada" | "cancelada";

type Fechas = { creado_en: string; actualizado_en: string };

export type Club = Fechas & {
  id: string;
  slug: string;
  nombre: string;
  ciudad: string;
  direccion: string;
  telefono: string;
  zona_horaria: string;
  color_principal: string;
  color_acento: string;
  intervalo_inicio_min: number;
};

export type Personal = Fechas & {
  id: string;
  club_id: string;
  user_id: string | null;
  email: string;
  nombre: string;
  rol: Rol;
};

export type Cancha = Fechas & {
  id: string;
  club_id: string;
  nombre: string;
  deporte: Deporte;
  techada: boolean;
  activa: boolean;
  orden: number;
  foto_path: string | null;
};

export type Horario = {
  club_id: string;
  dia: number;
  abierto: boolean;
  abre_min: number;
  cierra_min: number;
  actualizado_en: string;
};

export type Tarifa = Fechas & {
  id: string;
  club_id: string;
  deporte: Deporte;
  duracion_min: number;
  precio: number;
  sena_pct: number;
  cancha_id: string | null;
  dias: number[];
  desde_min: number;
  hasta_min: number;
  especial: boolean;
};

export type Socio = Fechas & {
  id: string;
  club_id: string;
  user_id: string | null;
  nombre: string;
  apellido: string;
  telefono: string;
  email: string | null;
  categoria: number | null;
  posicion: Posicion | null;
  foto_path: string | null;
  activo: boolean;
  busqueda: string;
};

/** Todo lo que ocupa una cancha: reservas con precio y también bloqueos. */
export type Reserva = Fechas & {
  id: string;
  club_id: string;
  cancha_id: string;
  tipo: TipoTurno;
  estado: EstadoReserva;
  fecha: string;
  inicio_min: number;
  fin_min: number;
  socio_id: string | null;
  nombre: string;
  telefono: string | null;
  nota: string;
  precio: number | null;
  sena: number | null;
  turno_fijo_id: string | null;
  creado_por: string | null;
  cancelado_por: string | null;
  cancelado_en: string | null;
};

type Requerido<T, K extends keyof T> = Pick<T, K> & Partial<T>;

type DatosTurno = {
  p_fecha: string;
  p_inicio_min: number;
  p_fin_min: number;
  p_socio: string | null;
  p_nombre: string;
  p_telefono: string | null;
  p_nota: string;
};

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.2" };
  public: {
    Tables: {
      clubes: Tabla<Club, Requerido<Club, "slug" | "nombre">>;
      personal: Tabla<Personal, Requerido<Personal, "club_id" | "email" | "nombre" | "rol">>;
      canchas: Tabla<Cancha, Requerido<Cancha, "club_id" | "nombre" | "deporte">>;
      horarios: Tabla<Horario, Requerido<Horario, "club_id" | "dia" | "abre_min" | "cierra_min">>;
      tarifas: Tabla<
        Tarifa,
        Requerido<Omit<Tarifa, "especial">, "club_id" | "deporte" | "duracion_min" | "precio" | "sena_pct">,
        "especial"
      >;
      socios: Tabla<
        Socio,
        Requerido<Omit<Socio, "busqueda">, "club_id" | "nombre" | "apellido" | "telefono">,
        "busqueda"
      >;
      // Se escribe con cargar_turno, editar_turno y cancelar_turno.
      reservas: Tabla<
        Reserva,
        never,
        never,
        [
          {
            foreignKeyName: "reservas_socio";
            columns: ["club_id", "socio_id"];
            isOneToOne: false;
            referencedRelation: "socios";
            referencedColumns: ["club_id", "id"];
          },
        ]
      >;
    };
    Views: Record<never, never>;
    Functions: {
      cotizar: {
        Args: { p_cancha: string; p_inicio: string; p_duracion_min: number };
        Returns: { tarifa_id: string; precio: number; sena: number }[];
      };
      cotizar_turno: {
        Args: { p_cancha: string; p_fecha: string; p_inicio_min: number; p_fin_min: number };
        Returns: { precio: number; sena: number }[];
      };
      cargar_turno: {
        Args: DatosTurno & {
          p_club: string;
          p_tipo: TipoTurno;
          p_canchas: string[];
          p_semanal: boolean;
          p_saltear: boolean;
        };
        Returns: number;
      };
      editar_turno: { Args: DatosTurno & { p_id: string; p_cancha: string }; Returns: undefined };
      cancelar_turno: { Args: { p_id: string; p_siguientes: boolean }; Returns: undefined };
      guardar_mi_ficha: {
        Args: {
          p_club: string;
          p_nombre: string;
          p_apellido: string;
          p_telefono: string;
          p_posicion: Posicion | null;
        };
        Returns: string;
      };
      guardar_mi_foto: { Args: { p_club: string; p_foto_path: string }; Returns: undefined };
      vincular_cuenta: { Args: Record<PropertyKey, never>; Returns: undefined };
    };
    Enums: {
      deporte: Deporte;
      posicion: Posicion;
      rol_personal: Rol;
      tipo_turno: TipoTurno;
      estado_reserva: EstadoReserva;
    };
    CompositeTypes: Record<never, never>;
  };
};
