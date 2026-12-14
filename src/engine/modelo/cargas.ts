/**
 * Cargas del modelo según RNE E.020 y pesos volumétricos usuales.
 *
 * Se separan carga muerta y viva para poder mayorar con 1.4D + 1.7L y para
 * que el metrado pueda explicar de dónde sale cada tonelada.
 */

import { CARGA, SUELO } from '../reglas/reglas';
import type { TipoNivel, TipoSuelo } from './tipos';

/**
 * Peso propio total de la losa aligerada según E.020 (Anexo 1): incluye
 * concreto, viguetas y bloques de aligeramiento. No usar solo el volumen de
 * concreto: subestimaría la carga muerta entre 90 y 150 kg/m².
 */
function pesoLosaAligerada(espesorCm: number): number {
  const filas = [...CARGA.pesoLosaAligerada].sort((a, b) => a.espesor - b.espesor);
  const exacta = filas.find(f => Math.abs(f.espesor - espesorCm) < 1e-9);
  if (exacta) return exacta.peso;

  const menor = filas[0];
  const mayor = filas[filas.length - 1];
  if (espesorCm <= menor.espesor) return menor.peso;
  if (espesorCm >= mayor.espesor) return mayor.peso;

  for (let i = 1; i < filas.length; i++) {
    const anterior = filas[i - 1];
    const siguiente = filas[i];
    if (espesorCm < siguiente.espesor) {
      const t = (espesorCm - anterior.espesor) / (siguiente.espesor - anterior.espesor);
      return anterior.peso + t * (siguiente.peso - anterior.peso);
    }
  }

  return mayor.peso;
}

export interface CargaLosa {
  pesoPropio: number; // kg/m²
  acabados: number;
  tabiques: number;
  muerta: number;
  viva: number;
  servicio: number;
}

/** Carga por m² de losa aligerada, separada en muerta y viva. */
export function cargaLosa(espesorCm: number, tipo: TipoNivel): CargaLosa {
  const pesoPropio = pesoLosaAligerada(espesorCm);
  const acabados = CARGA.acabadosPiso;
  const tabiques = tipo === 'piso' ? CARGA.tabiques : 0;
  const viva = tipo === 'azotea' ? CARGA.vivaAzotea : CARGA.vivaVivienda;
  const muerta = pesoPropio + acabados + tabiques;

  return {
    pesoPropio,
    acabados,
    tabiques,
    muerta,
    viva,
    servicio: muerta + viva,
  };
}

/** Peso propio de una viga o columna, en kg/m. */
export function pesoViga(bCm: number, hCm: number): number {
  return (bCm / 100) * (hCm / 100) * CARGA.pesoConcreto;
}

/** Peso de un muro de albañilería con acabados, en kg/m de longitud. */
export function pesoMuro(espesorM: number, alturaM: number): number {
  return (espesorM * CARGA.pesoAlbanileria + CARGA.acabadosMuro) * alturaM;
}

/** Presión admisible efectiva en kg/cm². Devuelve 0 si falta el dato manual. */
export function presionAdmisible(p: { suelo: TipoSuelo; pa?: number }): number {
  if (p.suelo === 'manual') {
    return p.pa && p.pa > 0 ? p.pa : 0;
  }
  return SUELO[p.suelo];
}

/** Redondeo hacia arriba a un paso comercial (5 cm, 0.05 m, etc.). */
export function redondearArriba(valor: number, paso: number): number {
  if (!Number.isFinite(valor) || paso <= 0) return valor;
  return Math.ceil((valor - 1e-9) / paso) * paso;
}
