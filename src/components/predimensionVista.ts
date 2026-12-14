import type { BasePredimension } from '../engine/predimensionar';

/** Vista lista para mostrar de cualquier sugerencia del motor. */
export interface PredimensionVista {
  medida: string;
  detalle?: string;
  regla: string;
  supuestos: string[];
  noAplica: string[];
  requiereIngeniero: boolean;
  motivo?: string;
  aviso?: string;
}

export function vistaBase(p: BasePredimension, medida: string, detalle?: string): PredimensionVista {
  return {
    medida,
    detalle,
    regla: p.regla,
    supuestos: p.supuestos,
    noAplica: p.noAplica,
    requiereIngeniero: p.requiereIngeniero,
    motivo: p.motivo,
    aviso: p.aviso,
  };
}

export const SUELO_OPCIONES = [
  { valor: 'blando', label: 'Blando', detalle: '0.80 kg/cm²' },
  { valor: 'intermedio', label: 'Intermedio', detalle: '1.20 kg/cm²' },
  { valor: 'duro', label: 'Duro', detalle: '2.00 kg/cm²' },
] as const;
