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
 * estudio de suelos y el ingeniero deben confirmar el perfil real. Cuando el
 * usuario ingresa una presión manual sin perfil, se asume S3 conservador.
 */

import { MURO, SISMO } from '../reglas/reglas';
import type { DatosCasa, Direccion, TipoSuelo } from './tipos';

export type PerfilSuelo = 'S0' | 'S1' | 'S2' | 'S3';

export interface MuroDensidad {
  dir: Direccion;
  longitud: number; // m — longitud total del tramo
  espesor: number;  // m
  vano?: number;    // m — ancho total de vanos
  longitudNeta?: number; // m — longitud útil = longitud - vano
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
  manual: boolean;
  /** Longitud neta (sin vanos) de todos los tramos activos, en metros. */
  longitudNetaX: number;
  longitudNetaY: number;
  /** Longitud neta de los tramos que alcanzan el mínimo útil (1.2 m). */
  longitudUtilX: number;
  longitudUtilY: number;
  tramosX: number;
  tramosY: number;
  tramosUtilesX: number;
  tramosUtilesY: number;
  /** Ancho total de vanos descontado en cada dirección, en metros. */
  vanosX: number;
  vanosY: number;
}

/**
 * Mapeo conservador desde la categoría del tablero al perfil E.030:
 * duro → S1 (no S0, para no asumir roca), intermedio → S2, blando → S3.
 * "manual" no dice perfil; se usa S3 conservador y se declara como supuesto.
 */
export function perfilDeSuelo(suelo: TipoSuelo): PerfilSuelo {
  if (suelo === 'duro') return 'S1';
  if (suelo === 'intermedio') return 'S2';
  return 'S3';
}

function longitudNetaMuro(m: MuroDensidad): number {
  if (typeof m.longitudNeta === 'number' && Number.isFinite(m.longitudNeta)) {
    return Math.max(0, m.longitudNeta);
  }
  const vano = typeof m.vano === 'number' && Number.isFinite(m.vano) ? Math.max(0, m.vano) : 0;
  return Math.max(0, m.longitud - vano);
}

export function calcularDensidadMuros(
  datos: DatosCasa,
  areaPlanta: number,
  muros: MuroDensidad[],
): DensidadMuros {
  const calcularEje = (dir: Direccion) => {
    const delEje = muros.filter(m => m.dir === dir);
    let longitudNeta = 0;
    let longitudUtil = 0;
    let areaUtil = 0;
    let tramosUtiles = 0;
    let vanos = 0;
    for (const muro of delEje) {
      const neta = longitudNetaMuro(muro);
      const vano = typeof muro.vano === 'number' && Number.isFinite(muro.vano)
        ? Math.max(0, muro.vano)
        : Math.max(0, muro.longitud - neta);
      longitudNeta += neta;
      vanos += vano;
      if (neta >= MURO.longitudMinimaPortante - 1e-9) {
        longitudUtil += neta;
        areaUtil += neta * muro.espesor;
        tramosUtiles += 1;
      }
    }
    return {
      longitudNeta,
      longitudUtil,
      areaUtil,
      tramos: delEje.length,
      tramosUtiles,
      vanos,
    };
  };

  const ejeX = calcularEje('x');
  const ejeY = calcularEje('y');
  const areaX = ejeX.areaUtil;
  const areaY = ejeY.areaUtil;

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
    manual: datos.suelo === 'manual',
    longitudNetaX: ejeX.longitudNeta,
    longitudNetaY: ejeY.longitudNeta,
    longitudUtilX: ejeX.longitudUtil,
    longitudUtilY: ejeY.longitudUtil,
    tramosX: ejeX.tramos,
    tramosY: ejeY.tramos,
    tramosUtilesX: ejeX.tramosUtiles,
    tramosUtilesY: ejeY.tramosUtiles,
    vanosX: ejeX.vanos,
    vanosY: ejeY.vanos,
  };
}
