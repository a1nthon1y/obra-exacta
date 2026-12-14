/**
 * Densidad de muros portantes según E.070 Art. 19.2b.
 *
 *   Σ L·t / Ap ≥ Z·U·S·N / 56
 *
 * E.070 no trae una tabla de densidades: la provisión es la fórmula 19.2b.
 * La Tabla 2 de E.070 es otra cosa (limitaciones de la unidad de albañilería).
 *
 * El modelo de la app no pide el perfil de suelo E.030, así que lo deriva de
 * la categoría geotécnica del tablero. Es una simplificación declarada: el
 * estudio de suelos y el ingeniero deben confirmar el perfil real.
 */

import { MURO, SISMO } from '../reglas/reglas';
import type { DatosCasa, Direccion, TipoSuelo } from './tipos';

export type PerfilSuelo = 'S0' | 'S1' | 'S2' | 'S3';

export interface MuroDensidad {
  dir: Direccion;
  longitud: number; // m
  espesor: number;  // m
}

export interface DensidadMuros {
  xPct: number;
  yPct: number;
  minimaPct: number;
  z: number;
  u: number;
  s: number;
  perfil: PerfilSuelo;
  cumple: boolean;
  cerca: boolean;
}

/**
 * Mapeo conservador desde la categoría del tablero al perfil E.030:
 * duro → S1 (no S0, para no asumir roca), intermedio → S2, blando → S3.
 * "manual" no dice perfil; se usa S2 y se declara como supuesto.
 */
function perfilDeSuelo(suelo: TipoSuelo): PerfilSuelo {
  if (suelo === 'duro') return 'S1';
  if (suelo === 'blando') return 'S3';
  return 'S2';
}

export function calcularDensidadMuros(
  datos: DatosCasa,
  areaPlanta: number,
  muros: MuroDensidad[],
): DensidadMuros {
  const murosUtiles = muros.filter(m => m.longitud >= MURO.longitudMinimaPortante - 1e-9);
  const areaX = murosUtiles
    .filter(m => m.dir === 'x')
    .reduce((s, m) => s + m.longitud * m.espesor, 0);
  const areaY = murosUtiles
    .filter(m => m.dir === 'y')
    .reduce((s, m) => s + m.longitud * m.espesor, 0);

  const perfil = perfilDeSuelo(datos.suelo);
  const z = SISMO.zonaZ.find(f => f.zona === Number(datos.zonaSismica))?.z ?? 0;
  const u = SISMO.factorUsoVivienda;
  const s = SISMO.factorSuelo[String(datos.zonaSismica)]?.[perfil] ?? 0;
  const minima = z > 0 && s > 0 && areaPlanta > 0
    ? (z * u * s * datos.pisos) / MURO.densidadMinimaDenominador
    : 0;

  const xPct = areaPlanta > 0 ? (areaX / areaPlanta) * 100 : 0;
  const yPct = areaPlanta > 0 ? (areaY / areaPlanta) * 100 : 0;
  const minimaPct = minima * 100;
  const cumple = minimaPct > 0 && xPct >= minimaPct - 1e-9 && yPct >= minimaPct - 1e-9;
  const cerca = minimaPct > 0
    && !cumple
    && xPct >= minimaPct * MURO.densidadAviso - 1e-9
    && yPct >= minimaPct * MURO.densidadAviso - 1e-9;

  return {
    xPct,
    yPct,
    minimaPct,
    z,
    u,
    s,
    perfil,
    cumple,
    cerca,
  };
}
