/**
 * Predimensionado orientativo para una casa de 1–2 pisos.
 *
 * IMPORTANTE: esto NO es un diseño estructural. Son reglas prácticas de obra
 * peruana (RNE E.070 para albañilería confinada, E.060 para concreto armado,
 * A.010/A.020 para escaleras) para que una persona sin planos pueda estimar
 * medidas y materiales. Fuera de la envolvente (pórticos, 3+ pisos, luces
 * grandes, suelo blando) cada función devuelve `requiereIngeniero: true` con
 * el motivo, y la app NO debe presentar la medida como segura.
 *
 * Contrato de calidad (verificado en predimensionar.test.ts):
 * si `requiereIngeniero === false`, correr la calculadora real con esas
 * medidas NO debe producir ningún aviso `bad`. La app nunca sugiere una
 * medida que ella misma marca en rojo.
 *
 * Pendiente: validar estos rangos con un ingeniero colegiado antes de publicar.
 */

import TABLAS from './tablas.json';
import { sugerirColumna, sugerirZapata } from './sugerir';

export type ElementoPredimension =
  | 'columna'
  | 'viga'
  | 'losa'
  | 'muro'
  | 'cimiento'
  | 'escalera'
  | 'zapata';

/** Planta simple de la casa: un paño rectangular dividido en ejes. */
export interface PlantaCasa {
  largo: number;   // m
  ancho: number;   // m
  nPanosX: number; // paños en la dirección del largo
  nPanosY: number; // paños en la dirección del ancho
}

/**
 * Datos que el usuario escribe UNA vez y comparten todas las calculadoras.
 * Es la fuente de verdad del predimensionado: la misma luz, el mismo sistema
 * y el mismo suelo alimentan columna, viga, losa, cimiento y zapata.
 */
export interface ContextoPredimension {
  pisos: 1 | 2;
  sistema: 'confinada' | 'porticos';
  luz: number;         // m — distancia entre apoyos (columna a columna)
  alturaPiso: number;  // m — de piso terminado a piso terminado
  suelo: 'blando' | 'intermedio' | 'duro';
  pa?: number;         // kg/cm² — presión admisible cuando el suelo es "manual"
  planta?: PlantaCasa;
}

export const CONTEXTO_PREDIMENSION_INICIAL: ContextoPredimension = {
  pisos: 1,
  sistema: 'confinada',
  luz: 4,
  alturaPiso: 2.8,
  suelo: 'intermedio',
};

export interface BasePredimension {
  elemento: ElementoPredimension;
  /** Regla de obra con la que se obtuvo la medida (para mostrar "por qué"). */
  regla: string;
  /** Rango en el que se mueve la medida usual, en texto. */
  rangoUsual: string;
  supuestos: string[];
  noAplica: string[];
  requiereIngeniero: boolean;
  motivo?: string;
  /** Advertencia que no impide usar la medida (ej: revisar dos tramos). */
  aviso?: string;
}

export interface PredimensionColumna extends BasePredimension {
  b: number;
  h: number;
  nVar: number;
  dVar: string;
  dEst: string;
}

export interface PredimensionViga extends BasePredimension {
  b: number;
  h: number;
  nSup: number;
  dSup: string;
  nInf: number;
  dInf: string;
  dEst: string;
  rec: number;
}

export interface PredimensionLosa extends BasePredimension {
  espesor: 17 | 20 | 22 | 25 | 30;
  nInf: number;
  dInf: string;
  nBast: number;
  dBast: string;
}

export interface PredimensionMuro extends BasePredimension {
  aparejo: 'soga' | 'cabeza' | 'canto';
  ladrillo: 'kk18' | 'pand';
  lb: number;
  ab: number;
  hb: number;
  junta: number;
  mezcla: number;
  uso: 'portante' | 'tabique';
  alto: number;
}

export interface PredimensionCimiento extends BasePredimension {
  ancho: number;      // m
  prof: number;       // m — profundidad de zanja
  esp: number;        // m — espesor del sobrecimiento
  alto: number;       // m — sobrecimiento visible
  altoCimiento: number; // m
  carga: number;      // t/m — carga lineal estimada
}

export interface PredimensionEscalera extends BasePredimension {
  altura: number;   // m
  ancho: number;    // m
  huella: number;   // cm
  lanza: number;    // cm
  contrahuella: number; // cm — informativa
  desarrollo: number;   // m — informativa
}

export interface PredimensionZapata extends BasePredimension {
  bCol: number;
  hCol: number;
  lado: number;      // m
  espesorCm: number;
  carga: number;     // t
  areaTrib: number;  // m²
  pa: number;        // kg/cm² efectiva
  pos: 'esquina' | 'borde' | 'centro';
  cant: number;
}

const NO_APLICA_CASA = [
  'Edificios de 3 pisos o más',
  'Pórticos y columnas libres (requieren análisis estructural)',
  'Luces mayores a 5 m entre apoyos',
  'Suelo blando, relleno o ladera sin estudio de suelos',
  'Plantas irregulares, ampliaciones o voladizos',
];

const NOMBRE_SUELO: Record<ContextoPredimension['suelo'], string> = {
  blando: 'blando (0.80 kg/cm²)',
  intermedio: 'intermedio (1.20 kg/cm²)',
  duro: 'duro (2.00 kg/cm²)',
};

export function supuestosBase(ctx: ContextoPredimension): string[] {
  return [
    `Vivienda de ${ctx.pisos} piso${ctx.pisos > 1 ? 's' : ''}`,
    ctx.sistema === 'confinada'
      ? 'Albañilería confinada con muro de soga (13 cm)'
      : 'Pórticos (columnas libres)',
    `Luz entre apoyos: ${ctx.luz.toFixed(1)} m`,
    `Altura entre pisos: ${ctx.alturaPiso.toFixed(2)} m`,
    ctx.pa && ctx.pa > 0
      ? `Presión admisible declarada: ${ctx.pa.toFixed(2)} kg/cm²`
      : `Suelo ${NOMBRE_SUELO[ctx.suelo]}`,
    'Cargas de vivienda: 1.0 t/m² por piso (techo + muros + uso)',
  ];
}

function base(
  elemento: ElementoPredimension,
  ctx: ContextoPredimension,
  extra: string[] = [],
): Pick<BasePredimension, 'elemento' | 'supuestos' | 'noAplica' | 'requiereIngeniero'> {
  return {
    elemento,
    supuestos: [...supuestosBase(ctx), ...extra],
    noAplica: NO_APLICA_CASA,
    requiereIngeniero: false,
  };
}

// ─── COLUMNA ──────────────────────────────────────────────────────────────────

export function predimensionarColumna(ctx: ContextoPredimension): PredimensionColumna {
  const s = sugerirColumna({ pisos: ctx.pisos, sis: ctx.sistema, luz: ctx.luz });
  return {
    elemento: 'columna',
    b: s.b,
    h: s.h,
    nVar: s.nVar,
    dVar: s.dVar,
    dEst: s.dEst,
    regla: ctx.sistema === 'confinada'
      ? 'Columna de confinamiento: 13 cm (espesor del muro de soga) y peralte según pisos y luz; mínimo 4 barras (RNE E.070).'
      : 'Pórticos: la sección depende del análisis estructural (RNE E.060).',
    rangoUsual: s.requiereIngeniero ? '—' : `13 × ${s.h} cm`,
    supuestos: s.supuestos,
    noAplica: s.noAplica,
    requiereIngeniero: s.requiereIngeniero,
    motivo: s.motivo,
  };
}

// ─── VIGA ─────────────────────────────────────────────────────────────────────

export function predimensionarViga(p: {
  contexto: ContextoPredimension;
  espesorLosa?: number;
}): PredimensionViga {
  const { contexto: ctx, espesorLosa = 0 } = p;
  const extra = ['Viga de confinamiento (solera) sobre muro de 13 cm'];
  if (espesorLosa > 0) extra.push(`Espesor de losa sobre la viga: ${espesorLosa} cm`);
  const supuestos = base('viga', ctx, extra);

  if (ctx.sistema === 'porticos') {
    return {
      ...supuestos,
      b: 25,
      h: 40,
      nSup: 2,
      dSup: '1/2',
      nInf: 3,
      dInf: '5/8',
      dEst: '3/8',
      rec: 4,
      regla: 'Pórticos: peralte ≈ L/10–L/12 y ancho ≥ 25 cm (RNE E.060).',
      rangoUsual: '25 × 40 cm o más',
      requiereIngeniero: true,
      motivo: 'En pórticos la viga trabaja con la losa y el sismo; la sección y el acero los define el análisis estructural.',
    };
  }

  if (ctx.luz > 5) {
    return {
      ...supuestos,
      b: 13,
      h: 35,
      nSup: 2,
      dSup: '1/2',
      nInf: 2,
      dInf: '1/2',
      dEst: '1/4',
      rec: 4,
      regla: 'Viga de confinamiento: h ≥ L/16 con mínimo 20 cm.',
      rangoUsual: '13 × 30 a 13 × 35 cm',
      requiereIngeniero: true,
      motivo: `Una luz de ${ctx.luz.toFixed(1)} m supera la envolvente de 5 m; divide el paño con una viga intermedia o consulta a un ingeniero.`,
    };
  }

  // Peralte: la propia calculadora advierte por debajo de L/16 (deflexión),
  // así que la sugerencia parte de ese mismo criterio y nunca lo contradice.
  const h = Math.max(20, Math.ceil((ctx.luz * 100) / 16 / 5) * 5);
  const dLong = ctx.luz > 4 ? '1/2' : '3/8';

  return {
    ...supuestos,
    b: 13,
    h,
    nSup: 2,
    dSup: dLong,
    nInf: 2,
    dInf: dLong,
    dEst: '1/4',
    rec: 4,
    regla: 'Solera de confinamiento: b = 13 cm (muro de soga); h ≥ L/16 (deflexión) con mínimo 20 cm; 4 varillas y estribos Ø 1/4" (RNE E.070).',
    rangoUsual: `13 × ${h} cm`,
  };
}

// ─── LOSA ALIGERADA ───────────────────────────────────────────────────────────

const ESPESORES_LOSA = TABLAS.espesorLosa.auto as Array<{ luz_max: number; esp: 17 | 20 | 22 | 25 | 30 }>;

export function predimensionarLosa(p: {
  contexto: ContextoPredimension;
  largo: number;   // m — luz de la vigueta
  ancho: number;   // m — ancho del paño
}): PredimensionLosa {
  const { contexto: ctx, largo, ancho } = p;
  const extra = [`Viguetas en la dirección de ${largo.toFixed(2)} m`, `Paño de ${largo.toFixed(2)} × ${ancho.toFixed(2)} m`];

  if (largo <= 0 || ancho <= 0) {
    return {
      ...base('losa', ctx, extra),
      espesor: 22,
      nInf: 2,
      dInf: '1/2',
      nBast: 1,
      dBast: '3/8',
      regla: 'Espesor según la luz de la vigueta (tabla de losa aligerada).',
      rangoUsual: '17 a 30 cm',
      requiereIngeniero: true,
      motivo: 'Falta el largo o el ancho del paño para dimensionar la losa.',
    };
  }

  const fila = ESPESORES_LOSA.find(f => largo <= f.luz_max);
  if (!fila) {
    return {
      ...base('losa', ctx, extra),
      espesor: 30,
      nInf: 2,
      dInf: '1/2',
      nBast: 1,
      dBast: '3/8',
      regla: 'Losa aligerada unidireccional: la luz de vigueta no debería pasar de 7.5 m.',
      rangoUsual: '17 a 30 cm',
      requiereIngeniero: true,
      motivo: `Una luz de vigueta de ${largo.toFixed(1)} m supera los 7.5 m habituales: requiere viga intermedia o losa en dos sentidos.`,
    };
  }

  return {
    ...base('losa', ctx, extra),
    espesor: fila.esp,
    nInf: 2,
    dInf: '1/2',
    nBast: 1,
    dBast: '3/8',
    regla: 'Espesor por luz de vigueta: 17 cm ≤ 4.0 m · 22 cm ≤ 5.5 m · 25 cm ≤ 6.5 m · 30 cm ≤ 7.5 m. Viguetas cada 0.40 m como máximo.',
    rangoUsual: `${fila.esp} cm para ${largo.toFixed(1)} m`,
  };
}

// ─── MURO ─────────────────────────────────────────────────────────────────────

export function predimensionarMuro(p: {
  contexto: ContextoPredimension;
  alto: number;   // m — altura libre del muro
}): PredimensionMuro {
  const { contexto: ctx, alto } = p;
  const esbeltez = alto > 0 ? alto / 0.13 : 0;
  const extra = [
    `Altura libre del muro: ${alto.toFixed(2)} m`,
    `Esbeltez H/e = ${alto.toFixed(2)} / 0.13 = ${esbeltez.toFixed(1)} (límite 20, RNE E.070)`,
  ];

  const comun = {
    ...base('muro', ctx, extra),
    aparejo: 'soga' as const,
    ladrillo: 'kk18' as const,
    lb: 24,
    ab: 13,
    hb: 9,
    junta: 1.5,
    mezcla: 5,
    uso: 'portante' as const,
    alto,
    regla: 'Muro portante de soga (13 cm) con King Kong 18 huecos, junta 1.5 cm y mezcla 1:5; esbeltez H/e ≤ 20 (RNE E.070).',
    rangoUsual: '13 cm de espesor (soga), altura libre ≤ 2.60 m',
  };

  if (alto <= 0) {
    return {
      ...comun,
      requiereIngeniero: true,
      motivo: 'Falta la altura libre del muro para revisar la esbeltez.',
    };
  }

  if (esbeltez > 20 + 1e-9) {
    return {
      ...comun,
      requiereIngeniero: true,
      motivo: `Con ${alto.toFixed(2)} m de altura la esbeltez (${esbeltez.toFixed(1)}) supera el máximo de 20 de E.070: necesitas una viga que divida el paño o un muro de mayor espesor.`,
    };
  }

  return {
    ...comun,
    aviso: esbeltez > 17
      ? 'La esbeltez está cerca del límite sísmico (17 a 20): cumple E.070, pero conviene que un ingeniero revise el refuerzo.'
      : undefined,
  };
}

// ─── CIMIENTO CORRIDO ─────────────────────────────────────────────────────────

const PA_SUELO: Record<ContextoPredimension['suelo'], number> = {
  blando: 0.80,
  intermedio: 1.20,
  duro: 2.00,
};

export function predimensionarCimiento(p: {
  contexto: ContextoPredimension;
  largo: number;   // m — longitud total del cimiento
}): PredimensionCimiento {
  const { contexto: ctx } = p;
  const pa = ctx.pa && ctx.pa > 0 ? ctx.pa : PA_SUELO[ctx.suelo];
  // Carga lineal: 1.0 t/m² por piso sobre medio paño a cada lado del muro.
  const carga = ctx.pisos * (ctx.luz / 2);
  const extra = [
    `Presión admisible usada: ${pa.toFixed(2)} kg/cm²`,
    `Carga lineal estimada: ${carga.toFixed(2)} t/m`,
  ];

  const comun = {
    ...base('cimiento', ctx, extra),
    prof: 0.80,
    esp: 0.15,
    alto: 0.40,
    altoCimiento: 0.50,
    carga,
    regla: 'Cimiento corrido: ancho B = carga / presión admisible (0.50 a 0.90 m), zanja de 0.80 m y sobrecimiento de 0.15 m.',
    rangoUsual: '0.50 a 0.90 m de ancho',
  };

  if (ctx.sistema === 'porticos') {
    return {
      ...comun,
      ancho: 0.60,
      requiereIngeniero: true,
      motivo: 'En pórticos la cimentación usual es zapata aislada bajo cada columna, no cimiento corrido. Usa la calculadora de Zapata o consulta a un ingeniero.',
    };
  }

  if (ctx.suelo === 'blando') {
    return {
      ...comun,
      ancho: 0.60,
      requiereIngeniero: true,
      motivo: 'Suelo blando, relleno o ladera: la presión admisible y el tipo de cimentación los define el estudio de mecánica de suelos (RNE E.050).',
    };
  }

  const ancho = Math.min(0.90, Math.max(0.50, Math.ceil((carga / (pa * 10)) * 20) / 20));
  if (carga / (pa * 10) > 0.90) {
    return {
      ...comun,
      ancho: 0.90,
      requiereIngeniero: true,
      motivo: `La carga (${carga.toFixed(2)} t/m) pide un cimiento de ${(carga / (pa * 10)).toFixed(2)} m de ancho, fuera del rango usual de 0.90 m. Necesita diseño de cimentación.`,
    };
  }

  return { ...comun, ancho };
}

// ─── ESCALERA ─────────────────────────────────────────────────────────────────

export function predimensionarEscalera(p: {
  contexto: ContextoPredimension;
  ancho?: number;   // m
}): PredimensionEscalera {
  const { contexto: ctx } = p;
  const altura = ctx.alturaPiso;
  const ancho = Math.min(1.20, Math.max(0.90, p.ancho ?? 0.90));
  const n = Math.max(3, Math.ceil((altura * 100) / 18));
  const contrahuella = (altura * 100) / n;
  const nHuellas = n - 1;
  const extra = [
    `${n} contrahuellas de ${contrahuella.toFixed(1)} cm y ${nHuellas} huellas`,
    `Ancho libre: ${ancho.toFixed(2)} m`,
  ];

  // Huella por Blondel: 2·ch + hu entre 60 y 64 cm (mínimo normativo 25 cm).
  const huella = [25, 26, 27, 28].find(hu => {
    const b = 2 * contrahuella + hu;
    return b >= 60 - 1e-9 && b <= 64 + 1e-9;
  }) ?? 27;
  const desarrollo = (nHuellas * huella) / 100;

  const comun = {
    ...base('escalera', ctx, extra),
    altura,
    ancho,
    huella,
    lanza: 15,
    contrahuella,
    desarrollo,
    regla: 'Escalera recta: n = ceil(H/0.18); huella por Blondel (2·ch + hu = 60–64 cm, mínimo 25 cm); ancho ≥ 0.90 m; lanza de 15 cm.',
    rangoUsual: 'Huella 25 a 28 cm, ancho 0.90 a 1.20 m',
  };

  if (altura > 3.5) {
    return {
      ...comun,
      requiereIngeniero: true,
      motivo: `Una altura de ${altura.toFixed(2)} m en un solo tramo es mucha: lo usual es dividirla en dos tramos con meseta intermedia. Define el desarrollo con tu arquitecto o ingeniero.`,
    };
  }

  if (altura <= 0) {
    return {
      ...comun,
      requiereIngeniero: true,
      motivo: 'Falta la altura entre pisos para dimensionar la escalera.',
    };
  }

  return comun;
}

// ─── ZAPATA ───────────────────────────────────────────────────────────────────

export function predimensionarZapata(p: {
  contexto: ContextoPredimension;
  pos: 'esquina' | 'borde' | 'centro';
}): PredimensionZapata {
  const { contexto: ctx, pos } = p;
  const s = sugerirZapata({
    pisos: ctx.pisos,
    luz: ctx.luz,
    suelo: ctx.suelo,
    pa: ctx.pa,
    sis: ctx.sistema,
    pos,
  });

  return {
    elemento: 'zapata',
    bCol: s.bCol,
    hCol: s.hCol,
    lado: s.lado,
    espesorCm: Math.round(s.espesor * 100),
    carga: s.carga,
    areaTrib: s.areaTrib,
    pa: s.pa,
    pos: s.pos,
    cant: s.cant,
    regla: 'Zapata aislada: carga del área tributaria (1.0 t/m² por piso) dividida entre la presión admisible del suelo.',
    rangoUsual: '0.90 a 1.80 m de lado',
    supuestos: s.supuestos,
    noAplica: s.noAplica,
    requiereIngeniero: s.requiereIngeniero,
    motivo: s.motivo,
    aviso: s.aviso,
  };
}

// ─── CANTIDADES DESDE LA PLANTA ───────────────────────────────────────────────

export interface CantidadesCasa {
  columnas: number;
  vigas: number;
  m2Losa: number;
  mlMuro: number;
  mlCimiento: number;
}

/**
 * Deriva las cantidades de toda la casa a partir de la planta (ejes).
 * Es una aproximación de metrado: no descuenta vanos ni tabiques interiores
 * que no estén sobre los ejes.
 */
export function derivarCantidades(planta: PlantaCasa): CantidadesCasa {
  const largo = Math.max(0, planta.largo);
  const ancho = Math.max(0, planta.ancho);
  const nx = Math.max(1, Math.round(planta.nPanosX));
  const ny = Math.max(1, Math.round(planta.nPanosY));
  const ejesX = nx + 1;
  const ejesY = ny + 1;
  const perimetro = 2 * (largo + ancho);
  return {
    columnas: ejesX * ejesY,
    vigas: ejesX * ny + ejesY * nx,
    m2Losa: largo * ancho,
    mlMuro: perimetro,
    mlCimiento: perimetro,
  };
}
