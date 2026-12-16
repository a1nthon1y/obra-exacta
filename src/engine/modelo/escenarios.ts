/**
 * Escenarios "¿qué cambia si…?" del modelo de casa.
 *
 * Cada escenario modifica una copia de `DatosCasa`, reconstruye el mismo
 * `ModeloEstructural` y lo predimensiona con el motor real. No es un diseño
 * alternativo: sirve para que el usuario vea qué medida o carga se mueve antes
 * de llevar la consulta a un ingeniero.
 */

import { crearModelo } from './geometria';
import { predimensionarModelo } from './predimensionar';
import type { DatosCasa, ResultadoModelo } from './tipos';

export interface Escenario {
  id: string;
  etiqueta: string;
  detalle: string;
  cambios: Partial<DatosCasa>;
}

export interface MedidasResultado {
  losaEspesorCm: number;
  vigaSeccion: string;
  vigaPeralteCm: number;
  vigaAreaCm2: number;
  columnaSeccion: string;
  columnaAreaCm2: number;
  cimientoAnchoM: number;
  cargaServicioT: number;
  densidadMinPct: number;
  densidadMinimaPct: number;
  numeroVigas: number;
  numeroColumnas: number;
  requiereIngeniero: boolean;
  motivo: string;
}

export interface ResultadoEscenarioOk {
  ok: true;
  datos: DatosCasa;
  resultado: ResultadoModelo;
  medidas: MedidasResultado;
}

export interface ResultadoEscenarioError {
  ok: false;
  error: string;
}

export type ResultadoEscenario = ResultadoEscenarioOk | ResultadoEscenarioError;

/** Resumen homogéneo de las medidas que se comparan entre escenarios. */
export function medidasResultado(resultado: ResultadoModelo): MedidasResultado {
  const losaEspesorCm = Math.max(0, ...resultado.losas.map(l => l.espesor));
  const vigaMayor = resultado.vigas.reduce<ResultadoModelo['vigas'][number] | undefined>(
    (mayor, viga) => {
      if (!mayor) return viga;
      const area = viga.b * viga.h;
      const areaMayor = mayor.b * mayor.h;
      return area > areaMayor || (area === areaMayor && viga.h > mayor.h) ? viga : mayor;
    },
    undefined,
  );
  const columnaMayor = resultado.columnas.reduce<ResultadoModelo['columnas'][number] | undefined>(
    (mayor, columna) => {
      if (!mayor) return columna;
      return columna.b * columna.h > mayor.b * mayor.h ? columna : mayor;
    },
    undefined,
  );
  const cimientoAnchoM = Math.max(0, ...resultado.cimientos.map(c => c.ancho));
  const densidadMinPct = Math.min(
    resultado.cargas.densidadMurosX,
    resultado.cargas.densidadMurosY,
  );

  return {
    losaEspesorCm,
    vigaSeccion: vigaMayor ? `${vigaMayor.b}×${vigaMayor.h}` : '—',
    vigaPeralteCm: vigaMayor?.h ?? 0,
    vigaAreaCm2: vigaMayor ? vigaMayor.b * vigaMayor.h : 0,
    columnaSeccion: columnaMayor ? `${columnaMayor.b}×${columnaMayor.h}` : '—',
    columnaAreaCm2: columnaMayor ? columnaMayor.b * columnaMayor.h : 0,
    cimientoAnchoM,
    cargaServicioT: resultado.cargas.cargaServicioTotal / 1000,
    densidadMinPct,
    densidadMinimaPct: resultado.cargas.densidadMurosMinimaPct,
    numeroVigas: resultado.vigas.length,
    numeroColumnas: resultado.columnas.length,
    requiereIngeniero: resultado.requiereIngeniero,
    motivo: resultado.motivos[0] ?? '',
  };
}

/** Presets que tienen sentido para los datos actuales. */
export function escenariosDisponibles(datos: DatosCasa): Escenario[] {
  const escenarios: Escenario[] = [];

  if (datos.pisos === 1) {
    escenarios.push({
      id: 'piso-extra',
      etiqueta: 'Un piso más',
      detalle: 'La misma planta con 2 pisos: más carga en columnas, muros y cimentación.',
      cambios: { pisos: 2 },
    });
  }

  if (datos.sistema === 'confinada') {
    escenarios.push({
      id: 'porticos',
      etiqueta: 'Cambiar a pórticos',
      detalle: 'Sin muros portantes de albañilería; el motor deriva el diseño a un ingeniero.',
      cambios: { sistema: 'porticos', muros: undefined },
    });
  }

  if (datos.suelo !== 'blando') {
    const suelo = datos.suelo === 'duro' ? 'intermedio' : 'blando';
    escenarios.push({
      id: 'suelo-mas-blando',
      etiqueta: 'Suelo más blando',
      detalle: 'Un suelo más blando aumenta el factor sísmico y ensancha la cimentación.',
      cambios: { suelo, pa: undefined },
    });
  }

  if (datos.nPanosX > 1) {
    escenarios.push({
      id: 'menos-panos-x',
      etiqueta: 'Un paño menos en X',
      detalle: 'Menos columnas y vigas, pero luces más grandes en la dirección X.',
      cambios: { nPanosX: datos.nPanosX - 1, ejesX: undefined, muros: undefined },
    });
  }

  escenarios.push({
    id: 'planta-mas-larga',
    etiqueta: 'Planta 20% más larga',
    detalle: 'Misma cantidad de paños: las luces en X y el área de losa crecen.',
    cambios: {
      largo: Number((datos.largo * 1.2).toFixed(2)),
      ejesX: undefined,
    },
  });

  return escenarios;
}

/** Copia explícita de la configuración de muros para no compartir referencias. */
function clonarMuros(muros: DatosCasa['muros']): DatosCasa['muros'] {
  if (muros === undefined) return undefined;
  return {
    ...(muros.omitidos !== undefined ? { omitidos: [...muros.omitidos] } : {}),
    ...(muros.vanos !== undefined ? { vanos: { ...muros.vanos } } : {}),
  };
}

export function ejecutarEscenario(
  datos: DatosCasa,
  cambios: Partial<DatosCasa>,
): ResultadoEscenario {
  const datosEscenario: DatosCasa = { ...datos, ...cambios };
  const cambiaMuros = Object.prototype.hasOwnProperty.call(cambios, 'muros');
  if (cambiaMuros) {
    datosEscenario.muros = clonarMuros(cambios.muros);
  } else {
    datosEscenario.muros = clonarMuros(datos.muros);
  }
  try {
    const modelo = crearModelo(datosEscenario);
    const resultado = predimensionarModelo(modelo);
    return {
      ok: true,
      datos: datosEscenario,
      resultado,
      medidas: medidasResultado(resultado),
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error
        ? error.message
        : 'No se pudo calcular ese escenario con los datos actuales.',
    };
  }
}
