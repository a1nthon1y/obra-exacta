/**
 * Modelo estructural paramétrico de una casa de 1–2 pisos.
 *
 * El modelo es la fuente de verdad: la vista 3D, el plano 2D y el metrado
 * deben leer de aquí, nunca de los meshes de Three.js.
 *
 * MVP: planta rectangular con ejes regulares (o ejes personalizados), una
 * misma planta repetida en todos los niveles. Fuera de eso se deriva a un
 * ingeniero.
 */

export type Direccion = 'x' | 'y';
export type SistemaEstructural = 'confinada' | 'porticos';
export type TipoSuelo = 'blando' | 'intermedio' | 'duro' | 'manual';
export type ZonaSismica = 1 | 2 | 3 | 4;
export type PosicionColumna = 'esquina' | 'borde' | 'centro';
export type TipoNivel = 'piso' | 'azotea';
export type EstadoChequeo = 'ok' | 'warn' | 'bad' | 'info';

/** Muros apagados y vanos declarados por el usuario, indexados por viga. */
export interface MurosDatosCasa {
  /** IDs de viga (VX-... / VY-...) cuyo muro no existe en ese tramo. */
  omitidos?: string[];
  /** Ancho total de vanos en metros por ID de viga. */
  vanos?: Record<string, number>;
}

/** Datos que el usuario escribe una vez para generar el modelo. */
export interface DatosCasa {
  nombre: string;
  pisos: 1 | 2;
  sistema: SistemaEstructural;
  largo: number;   // m — dirección X
  ancho: number;   // m — dirección Y
  nPanosX: number; // paños en X
  nPanosY: number; // paños en Y
  alturaPiso: number; // m — de piso terminado a piso terminado
  suelo: TipoSuelo;
  pa?: number;     // kg/cm² — presión admisible cuando el suelo es "manual"
  zonaSismica: ZonaSismica;
  escalera: boolean;
  fc: 175 | 210 | 245 | 280;
  fy: 4200;
  /** Ejes personalizados en metros; si no se envían, se reparten iguales. */
  ejesX?: number[];
  ejesY?: number[];
  /** Configuración opcional de muros; ausente equivale a todos activos y sin vanos. */
  muros?: MurosDatosCasa;
  /** Azotea accesible o terraza: sobrecarga de uso 200 kg/m² (E.020). */
  azoteaTransitable?: boolean;
}

export interface EjeEstructural {
  id: string;      // 'X1', 'Y2'
  dir: Direccion;
  pos: number;     // m
  indice: number;
}

export interface PanoEstructural {
  id: string;      // 'P-1-1'
  ix: number;
  iy: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  anchoX: number;
  anchoY: number;
  luzCorta: number;
  luzLarga: number;
  /** Dirección en la que corren (y por tanto apoyan) las viguetas. */
  direccionViguetas: Direccion;
}

export interface PlantaEstructural {
  ejesX: EjeEstructural[];
  ejesY: EjeEstructural[];
  panos: PanoEstructural[];
  area: number; // m²
}

export interface ColumnaGeometria {
  id: string;      // 'C-1-1'
  ix: number;
  iy: number;
  x: number;
  y: number;
  posicion: PosicionColumna;
  areaTributaria: number; // m² por nivel
}

export interface VigaGeometria {
  id: string;      // 'VX-1-1' (corre en X, sobre la línea Y1)
  dir: Direccion;
  ejeFijo: number; // índice del eje perpendicular
  desde: number;   // índice del nodo inicial en su dirección
  hasta: number;   // índice del nodo final
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  luz: number;     // m
  bTributaria: number; // m — ancho de losa que baja a la viga
}

export interface MuroGeometria {
  id: string;
  vigaId: string;
  dir: Direccion;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  longitud: number; // m — longitud total del tramo
  vano: number;     // m — suma de anchos de vanos en el tramo
  longitudNeta: number; // m — longitud de albañilería = longitud - vano
  espesor: number;  // m
}

export interface CimientoGeometria {
  id: string;
  tipo: 'corrido' | 'zapata';
  refId: string; // id del muro o de la columna
  dir?: Direccion;
  x0?: number;
  y0?: number;
  x1?: number;
  y1?: number;
  x?: number;
  y?: number;
  longitud?: number; // m, solo corrido
}

export interface EscaleraGeometria {
  panoId: string;
  x0: number;
  y0: number;
  ancho: number; // m
  largo: number; // m — desarrollo disponible en el paño
}

export interface ElementosEstructurales {
  columnas: ColumnaGeometria[];
  vigas: VigaGeometria[];
  muros: MuroGeometria[];
  cimientos: CimientoGeometria[];
  escalera?: EscaleraGeometria;
}

export interface NivelEstructural {
  id: string;      // 'N1'
  indice: number;
  cota: number;    // m — nivel de la losa
  tipo: TipoNivel;
}

export interface ModeloEstructural {
  schema: 2;
  datos: DatosCasa;
  planta: PlantaEstructural;
  niveles: NivelEstructural[];
  elementos: ElementosEstructurales;
}

// ─── Resultado del predimensionado ───────────────────────────────────────────

export interface LosaPredimensionada {
  panoId: string;
  espesor: number; // cm
  direccionViguetas: Direccion;
  luz: number;     // m — luz de la vigueta
  ancho: number;   // m — ancho del paño
  regla: string;
}

export interface CargaVigaNivel {
  nivelId: string;
  tipo: TipoNivel;
  bTributaria: number; // m
  losaMuerta: number;  // kg/m
  losaViva: number;    // kg/m
  pesoPropio: number;  // kg/m
  muro: number;        // kg/m — solo pórticos (infill sobre la viga)
  escaleraMuerta: number; // kg/m — incremento por escalera sobre la losa
  escaleraViva: number;   // kg/m
  muerta: number;      // kg/m
  viva: number;        // kg/m
  servicio: number;    // kg/m
  ultima: number;      // kg/m
}

export interface VigaPredimensionada {
  vigaId: string;
  dir: Direccion;
  b: number; // cm
  h: number; // cm
  luz: number; // m
  bTributaria: number; // m
  cargas: CargaVigaNivel[];
  cargaGobierno: CargaVigaNivel;
  tipo: 'solera' | 'viga';
  regla: string;
}

export interface ColumnaPredimensionada {
  columnaId: string;
  posicion: PosicionColumna;
  areaTributaria: number; // m²
  b: number; // cm
  h: number; // cm
  nVar: number;
  dVar: string;
  dEst: string;
  cargaMuerta: number;   // t — servicio
  cargaViva: number;     // t — servicio
  cargaServicio: number; // t
  cargaUltima: number;   // t
  regla: string;
}

export interface MuroPredimensionado {
  muroId: string;
  vigaId: string;
  dir: Direccion;
  longitud: number; // m — longitud total del tramo
  vano: number;     // m — ancho total de vanos
  longitudNeta: number; // m — albañilería útil para densidad y peso
  espesor: number;  // m
  altura: number;   // m — altura libre bajo la viga
  esbeltez: number; // H/e
  cargaServicio: number; // t/m — carga total que baja al cimiento
  regla: string;
}

export interface CimientoPredimensionado {
  cimientoId: string;
  tipo: 'corrido' | 'zapata';
  refId: string;
  ancho: number; // m — ancho del corrido o lado de la zapata
  largo?: number;
  carga: number; // t/m (corrido) o t (zapata)
  pa: number;    // kg/cm²
  regla: string;
}

export interface EscaleraPredimensionada {
  panoId: string;
  altura: number;       // m
  ancho: number;        // m
  huella: number;       // cm
  contrahuella: number; // cm
  huellas: number;
  contrahuellas: number;
  desarrollo: number;   // m
  lanzamiento: number;  // cm
  blondel: number;      // cm
  regla: string;
}

export interface Chequeo {
  id: string;
  titulo: string;
  estado: EstadoChequeo;
  detalle: string;
  norma?: string;
}

export interface ResumenNivel {
  nivelId: string;
  tipo: TipoNivel;
  area: number;
  losaMuerta: number;  // kg total del nivel
  losaViva: number;    // kg total del nivel
  losaServicio: number;
  escaleraMuerta: number; // kg total del nivel — incremento sobre la losa
  escaleraViva: number;
}

export interface ResumenCargas {
  areaPlanta: number;
  areaConstruida: number;
  niveles: ResumenNivel[];
  cargaLosaMuerta: number;
  cargaLosaViva: number;
  cargaVigas: number;
  cargaMuros: number;
  cargaColumnas: number;
  cargaEscaleraMuerta: number;
  cargaEscaleraViva: number;
  cargaServicioTotal: number;
  cargaUltimaTotal: number;
  densidadMurosX: number; // %
  densidadMurosY: number; // %
  densidadMurosMinimaPct: number; // %
  densidadMurosPerfil: string; // perfil E.030 asumido (S1/S2/S3)
}

export interface ResultadoModelo {
  losas: LosaPredimensionada[];
  vigas: VigaPredimensionada[];
  columnas: ColumnaPredimensionada[];
  muros: MuroPredimensionado[];
  cimientos: CimientoPredimensionado[];
  escalera?: EscaleraPredimensionada;
  chequeos: Chequeo[];
  cargas: ResumenCargas;
  iteraciones: number;
  requiereIngeniero: boolean;
  motivos: string[];
  reglasVersion: string;
}
