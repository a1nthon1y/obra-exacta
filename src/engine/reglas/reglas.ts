/**
 * Lector tipado de la matriz de reglas estructurales.
 *
 * Ninguna constante del motor debe quedar "suelta" en el código: todas salen
 * de `reglas-estructurales.json`, que declara fuente, norma y estado de
 * validación. El test `reglas.test.ts` falla si alguna regla no tiene fuente.
 */

import documento from './reglas-estructurales.json';

export type EstadoRegla = 'por-validar' | 'validado';

export interface Regla<T = number> {
  valor: T;
  unidad: string;
  fuente: string;
  norma: string;
  estado: EstadoRegla;
  nota?: string;
}

const REGLAS = documento.reglas as Record<string, Regla<unknown>>;

/** Devuelve el valor de una regla. Falla fuerte si la regla no existe. */
export function regla<T = number>(id: string): T {
  const r = REGLAS[id];
  if (!r) throw new Error(`Regla estructural no encontrada: ${id}`);
  return r.valor as T;
}

/** Metadatos completos de una regla (fuente, norma, estado). */
export function metadatos(id: string): Regla<unknown> {
  const r = REGLAS[id];
  if (!r) throw new Error(`Regla estructural no encontrada: ${id}`);
  return r;
}

/**
 * Valida la matriz completa. Devuelve la lista de problemas; vacía = OK.
 * Se usa en tests y puede usarse en un script de CI antes de publicar.
 */
export function validarReglas(): string[] {
  const errores: string[] = [];
  const entradas = Object.entries(REGLAS);

  if (entradas.length === 0) errores.push('La matriz de reglas está vacía.');

  for (const [id, r] of entradas) {
    if (!r || typeof r !== 'object') {
      errores.push(`${id}: la regla no es un objeto.`);
      continue;
    }
    if (!('valor' in r)) errores.push(`${id}: falta "valor".`);
    if (typeof r.unidad !== 'string' || r.unidad.trim() === '') {
      errores.push(`${id}: falta "unidad".`);
    }
    if (typeof r.fuente !== 'string' || r.fuente.trim() === '') {
      errores.push(`${id}: falta "fuente".`);
    }
    if (typeof r.norma !== 'string' || r.norma.trim() === '') {
      errores.push(`${id}: falta "norma".`);
    }
    if (r.estado !== 'por-validar' && r.estado !== 'validado') {
      errores.push(`${id}: "estado" debe ser "por-validar" o "validado".`);
    }
  }

  return errores;
}

export const VERSION_REGLAS: string = documento.version;

// ─── Accesos tipados por familia ─────────────────────────────────────────────

export const CARGA = {
  pesoConcreto: regla<number>('carga.pesoConcretoArmado'),
  pesoAlbanileria: regla<number>('carga.pesoAlbanileria'),
  pesoLosaAligerada: regla<Array<{ espesor: number; peso: number }>>('carga.pesoLosaAligerada'),
  acabadosPiso: regla<number>('carga.acabadosPiso'),
  tabiques: regla<number>('carga.tabiques'),
  acabadosMuro: regla<number>('carga.acabadosMuro'),
  vivaVivienda: regla<number>('carga.vivaVivienda'),
  vivaEscalera: regla<number>('carga.vivaEscalera'),
  vivaAzotea: regla<number>('carga.vivaAzotea'),
  vivaAzoteaAccesible: regla<number>('carga.vivaAzoteaAccesible'),
  mayoracionMuerta: regla<number>('carga.mayoracionMuerta'),
  mayoracionViva: regla<number>('carga.mayoracionViva'),
  mayoracionZapata: regla<number>('carga.mayoracionZapata'),
} as const;

export const SUELO = {
  blando: regla<number>('suelo.paBlando'),
  intermedio: regla<number>('suelo.paIntermedio'),
  duro: regla<number>('suelo.paDuro'),
} as const;

export const LOSA = {
  espesores: regla<Array<{ luzMax: number; esp: number }>>('losa.espesores'),
  luzMaxima: regla<number>('losa.luzMaxima'),
  espesorMinimo: regla<number>('losa.espesorMinimo'),
  espesorMaximo: regla<number>('losa.espesorMaximo'),
  separacionViguetas: regla<number>('losa.separacionViguetas'),
  avisoDeflexionEspesor: regla<number>('losa.avisoDeflexionEspesor'),
  avisoDeflexionLuz: regla<number>('losa.avisoDeflexionLuz'),
} as const;

export const VIGA = {
  bConfinada: regla<number>('viga.bConfinada'),
  bPorticos: regla<number>('viga.bPorticos'),
  hMinimaConfinada: regla<number>('viga.hMinimaConfinada'),
  hMinimaPorticos: regla<number>('viga.hMinimaPorticos'),
  divisorDeflexionConfinada: regla<number>('viga.divisorDeflexionConfinada'),
  reaccionExterior2Tramos: regla<number>('viga.reaccionExterior2Tramos'),
  reaccionInterior2Tramos: regla<number>('viga.reaccionInterior2Tramos'),
  reaccionExterior3MasTramos: regla<number>('viga.reaccionExterior3MasTramos'),
  reaccionInterior3MasTramos: regla<number>('viga.reaccionInterior3MasTramos'),
  divisorDeflexionPorticos: regla<number>('viga.divisorDeflexionPorticos'),
  luzMaximaConfinada: regla<number>('viga.luzMaximaConfinada'),
  luzMaximaPorticos: regla<number>('viga.luzMaximaPorticos'),
  hMaxima: regla<number>('viga.hMaxima'),
  redondeo: regla<number>('viga.redondeo'),
  recubrimiento: regla<number>('viga.recubrimiento'),
} as const;

export const COLUMNA = {
  bMinimaConfinada: regla<number>('columna.bMinimaConfinada'),
  hMinimaConfinada: regla<number>('columna.hMinimaConfinada'),
  hConfinadaLuzMayor: regla<number>('columna.hConfinadaLuzMayor'),
  ladoMinimoPorticos: regla<number>('columna.ladoMinimoPorticos'),
  factorFc: regla<number>('columna.factorFc'),
  redondeo: regla<number>('columna.redondeo'),
  ladoMaximo: regla<number>('columna.ladoMaximo'),
  nVarMinima: regla<number>('columna.nVarMinima'),
  nVarConfinada2PisosLuzMayor: regla<number>('columna.nVarConfinada2PisosLuzMayor'),
  dVarConfinada1Piso: regla<string>('columna.dVarConfinada1Piso'),
  dVarConfinada2Pisos: regla<string>('columna.dVarConfinada2Pisos'),
  dVarConfinada2PisosLuzMayor: regla<string>('columna.dVarConfinada2PisosLuzMayor'),
  dVarPorticos: regla<string>('columna.dVarPorticos'),
  nVarPorticos: regla<number>('columna.nVarPorticos'),
  dEstribo: regla<string>('columna.dEstribo'),
} as const;

export const MURO = {
  espesorSoga: regla<number>('muro.espesorSoga'),
  espesorMinimo: regla<number>('muro.espesorMinimo'),
  esbeltezMaxima: regla<number>('muro.esbeltezMaxima'),
  esbeltezAviso: regla<number>('muro.esbeltezAviso'),
  densidadMinimaDenominador: regla<number>('muro.densidadMinimaDenominador'),
  longitudMinimaPortante: regla<number>('muro.longitudMinimaPortante'),
  densidadAviso: regla<number>('muro.densidadAviso'),
  altoVanoAsumido: regla<number>('muro.altoVanoAsumido'),
  anchoVanoAviso: regla<number>('muro.anchoVanoAviso'),
  fraccionVanoAviso: regla<number>('muro.fraccionVanoAviso'),
} as const;

export const SISMO = {
  zonaZ: regla<Array<{ zona: number; z: number }>>('sismo.zonaZ'),
  factorUsoVivienda: regla<number>('sismo.factorUsoVivienda'),
  factorSuelo: regla<Record<string, Record<string, number>>>('sismo.factorSuelo'),
} as const;

export const CIMIENTO = {
  profundidadMinima: regla<number>('cimiento.profundidadMinima'),
  anchoMinimoCorrido: regla<number>('cimiento.anchoMinimoCorrido'),
  anchoMaximoCorrido: regla<number>('cimiento.anchoMaximoCorrido'),
  zapataLadoMinimo: regla<number>('cimiento.zapataLadoMinimo'),
  zapataLadoMaximo: regla<number>('cimiento.zapataLadoMaximo'),
  espesorZapata: regla<number>('cimiento.espesorZapata'),
  sobrecimiento: regla<number>('cimiento.sobrecimiento'),
  redondeo: regla<number>('cimiento.redondeo'),
} as const;

export const ESCALERA = {
  huellaMinima: regla<number>('escalera.huellaMinima'),
  huellaMaxima: regla<number>('escalera.huellaMaxima'),
  huellaRecomendada: regla<number>('escalera.huellaRecomendada'),
  contrahuellaMaxima: regla<number>('escalera.contrahuellaMaxima'),
  anchoMinimo: regla<number>('escalera.anchoMinimo'),
  anchoMaximo: regla<number>('escalera.anchoMaximo'),
  blondelMinimo: regla<number>('escalera.blondelMinimo'),
  blondelMaximo: regla<number>('escalera.blondelMaximo'),
  lanzaMinima: regla<number>('escalera.lanzaMinima'),
  lanzaMaxima: regla<number>('escalera.lanzaMaxima'),
  lanzaPorDefecto: regla<number>('escalera.lanzaPorDefecto'),
  alturaMaximaTramo: regla<number>('escalera.alturaMaximaTramo'),
} as const;

export const ENVOLVENTE = {
  pisosMaximos: regla<number>('envolvente.pisosMaximos'),
  alturaPisoMinima: regla<number>('envolvente.alturaPisoMinima'),
  alturaPisoMaxima: regla<number>('envolvente.alturaPisoMaxima'),
  relacionPlantaAviso: regla<number>('envolvente.relacionPlantaAviso'),
  relacionPlantaMaxima: regla<number>('envolvente.relacionPlantaMaxima'),
  relacionPanosAviso: regla<number>('envolvente.relacionPanosAviso'),
  relacionPanosMaxima: regla<number>('envolvente.relacionPanosMaxima'),
  panosMaximos: regla<number>('envolvente.panosMaximos'),
} as const;
