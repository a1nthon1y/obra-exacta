import type { DatosCasa, TipoSuelo, ZonaSismica } from '../engine/modelo';

/**
 * Punto de partida del tablero de la casa.
 *
 * No es una "casa recomendada": es un ejemplo editable de 1 piso, 8 × 10 m,
 * con paños regulares. El usuario cambia sus medidas y el motor recalcula.
 */
export const DATOS_CASA_INICIAL: DatosCasa = {
  nombre: 'Mi casa',
  pisos: 1,
  sistema: 'confinada',
  largo: 8,
  ancho: 10,
  nPanosX: 2,
  nPanosY: 2,
  alturaPiso: 2.8,
  suelo: 'intermedio',
  zonaSismica: 2,
  escalera: true,
  fc: 210,
  fy: 4200,
};

/** Ejemplo de dos pisos para el botón "Ver un ejemplo". */
export const CASA_EJEMPLO: DatosCasa = {
  ...DATOS_CASA_INICIAL,
  nombre: 'Casa de ejemplo',
  pisos: 2,
};

export const SUELO_ETIQUETA: Record<TipoSuelo, string> = {
  blando: 'Blando / relleno',
  intermedio: 'Intermedio (arena o limo)',
  duro: 'Duro / roca',
  manual: 'Tengo q_adm del estudio',
};

export const ZONA_ETIQUETA: Record<ZonaSismica, string> = {
  1: 'Zona 1 · sismicidad baja',
  2: 'Zona 2 · sismicidad media',
  3: 'Zona 3 · sismicidad alta',
  4: 'Zona 4 · sismicidad muy alta',
};
