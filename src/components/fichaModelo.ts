import type { EtapaId } from '../config/etapas';
import type { ModeloEstructural, ResultadoModelo } from '../engine/modelo';
import { precargaElemento } from '../engine/modelo/precarga';
import type { PrecargaCalculadora } from '../engine/modelo/precarga';

export type TipoElementoModelo = 'losa' | 'viga' | 'columna' | 'muro' | 'cimiento' | 'escalera';

export interface SeleccionElemento {
  tipo: TipoElementoModelo;
  id: string;
}

export interface FilaFicha {
  etiqueta: string;
  valor: string;
}

export interface FichaElemento {
  tipo: TipoElementoModelo;
  id: string;
  titulo: string;
  subtitulo: string;
  filas: FilaFicha[];
  regla: string;
  calculadora: EtapaId;
  calculadoraLabel: string;
  luzSugerida: number;
  precarga: PrecargaCalculadora;
}

const CALCULADORA_LABEL: Record<EtapaId, string> = {
  cimientos: 'cimientos',
  zapata: 'zapata',
  muros: 'muros',
  columnas: 'columnas',
  vigas: 'vigas',
  losa: 'losa',
  acabados: 'acabados',
  escalera: 'escalera',
};

function luzMayor(modelo: ModeloEstructural): number {
  return Math.max(
    1,
    ...modelo.planta.panos.map(pano => Math.max(pano.anchoX, pano.anchoY)),
  );
}

/**
 * Convierte un elemento del modelo en una ficha legible. Es puro: no toca
 * store, DOM ni calculadoras. La página decide qué hacer con el botón.
 */
export function fichaElemento(
  modelo: ModeloEstructural,
  resultado: ResultadoModelo,
  seleccion: SeleccionElemento,
): FichaElemento | null {
  const luzBase = luzMayor(modelo);
  const precarga = precargaElemento(modelo, resultado, seleccion.tipo, seleccion.id);
  if (!precarga) return null;

  if (seleccion.tipo === 'losa') {
    const pred = resultado.losas.find(l => l.panoId === seleccion.id);
    const pano = modelo.planta.panos.find(p => p.id === seleccion.id);
    if (!pred || !pano) return null;
    return {
      tipo: 'losa',
      id: pred.panoId,
      titulo: 'Losa aligerada',
      subtitulo: `Paño ${pano.id} · ${pano.anchoX.toFixed(2)} × ${pano.anchoY.toFixed(2)} m`,
      filas: [
        { etiqueta: 'Espesor', valor: `${pred.espesor} cm` },
        { etiqueta: 'Viguetas', valor: `Corren en ${pred.direccionViguetas.toUpperCase()}` },
        { etiqueta: 'Luz de vigueta', valor: `${pred.luz.toFixed(2)} m` },
        { etiqueta: 'Ancho del paño', valor: `${pred.ancho.toFixed(2)} m` },
      ],
      regla: pred.regla,
      calculadora: 'losa',
      calculadoraLabel: CALCULADORA_LABEL.losa,
      luzSugerida: pred.luz,
      precarga,
    };
  }

  if (seleccion.tipo === 'viga') {
    const pred = resultado.vigas.find(v => v.vigaId === seleccion.id);
    const viga = modelo.elementos.vigas.find(v => v.id === seleccion.id);
    if (!pred || !viga) return null;
    const esSolera = pred.tipo === 'solera';
    return {
      tipo: 'viga',
      id: pred.vigaId,
      titulo: esSolera ? 'Solera de confinamiento' : 'Viga',
      subtitulo: `${viga.id} · corre en ${viga.dir.toUpperCase()} entre ejes · ${esSolera ? 'sobre muro' : 'flexural / pórtico'}`,
      filas: [
        { etiqueta: 'Tipo', valor: esSolera ? 'Solera sobre muro (E.070)' : 'Viga flexural / pórtico' },
        { etiqueta: 'Sección', valor: `${pred.b} × ${pred.h} cm` },
        { etiqueta: 'Luz libre', valor: `${pred.luz.toFixed(2)} m` },
        { etiqueta: 'Ancho tributario', valor: `${pred.bTributaria.toFixed(2)} m` },
        { etiqueta: 'Carga de servicio', valor: `${pred.cargaGobierno.servicio.toFixed(0)} kg/m` },
      ],
      regla: pred.regla,
      calculadora: 'vigas',
      calculadoraLabel: CALCULADORA_LABEL.vigas,
      luzSugerida: pred.luz,
      precarga,
    };
  }

  if (seleccion.tipo === 'columna') {
    const pred = resultado.columnas.find(c => c.columnaId === seleccion.id);
    const columna = modelo.elementos.columnas.find(c => c.id === seleccion.id);
    if (!pred || !columna) return null;
    return {
      tipo: 'columna',
      id: pred.columnaId,
      titulo: 'Columna',
      subtitulo: `${columna.id} · ${pred.posicion}`,
      filas: [
        { etiqueta: 'Sección', valor: `${pred.b} × ${pred.h} cm` },
        { etiqueta: 'Acero longitudinal', valor: `${pred.nVar} Ø ${pred.dVar}"` },
        { etiqueta: 'Estribos', valor: `Ø ${pred.dEst}"` },
        { etiqueta: 'Área tributaria', valor: `${pred.areaTributaria.toFixed(2)} m²` },
        { etiqueta: 'Carga de servicio', valor: `${pred.cargaServicio.toFixed(2)} t` },
      ],
      regla: pred.regla,
      calculadora: 'columnas',
      calculadoraLabel: CALCULADORA_LABEL.columnas,
      luzSugerida: luzBase,
      precarga,
    };
  }

  if (seleccion.tipo === 'muro') {
    const pred = resultado.muros.find(m => m.muroId === seleccion.id);
    if (!pred) return null;
    return {
      tipo: 'muro',
      id: pred.muroId,
      titulo: 'Muro de albañilería',
      subtitulo: `${pred.muroId} · ${pred.dir.toUpperCase()}`,
      filas: [
        { etiqueta: 'Longitud total', valor: `${pred.longitud.toFixed(2)} m` },
        { etiqueta: 'Vano total', valor: `${(pred.vano ?? 0).toFixed(2)} m` },
        { etiqueta: 'Longitud neta', valor: `${(pred.longitudNeta ?? pred.longitud).toFixed(2)} m` },
        { etiqueta: 'Altura libre', valor: `${pred.altura.toFixed(2)} m` },
        { etiqueta: 'Espesor', valor: `${(pred.espesor * 100).toFixed(0)} cm` },
        { etiqueta: 'Esbeltez H/e', valor: pred.esbeltez.toFixed(1) },
        { etiqueta: 'Carga al cimiento', valor: `${pred.cargaServicio.toFixed(2)} t/m` },
      ],
      regla: pred.regla,
      calculadora: 'muros',
      calculadoraLabel: CALCULADORA_LABEL.muros,
      luzSugerida: pred.longitud,
      precarga,
    };
  }

  if (seleccion.tipo === 'cimiento') {
    const pred = resultado.cimientos.find(c => c.cimientoId === seleccion.id);
    if (!pred) return null;
    const esCorrido = pred.tipo === 'corrido';
    return {
      tipo: 'cimiento',
      id: pred.cimientoId,
      titulo: esCorrido ? 'Cimiento corrido' : 'Zapata aislada',
      subtitulo: `${pred.cimientoId} · ${esCorrido ? 'bajo muro' : 'bajo columna'}`,
      filas: [
        { etiqueta: esCorrido ? 'Ancho' : 'Lado', valor: `${pred.ancho.toFixed(2)} m` },
        ...(esCorrido && pred.largo ? [{ etiqueta: 'Longitud', valor: `${pred.largo.toFixed(2)} m` }] : []),
        { etiqueta: 'Carga', valor: esCorrido ? `${pred.carga.toFixed(2)} t/m` : `${pred.carga.toFixed(2)} t` },
        { etiqueta: 'Presión admisible', valor: `${pred.pa.toFixed(2)} kg/cm²` },
      ],
      regla: pred.regla,
      calculadora: esCorrido ? 'cimientos' : 'zapata',
      calculadoraLabel: CALCULADORA_LABEL[esCorrido ? 'cimientos' : 'zapata'],
      luzSugerida: esCorrido && pred.largo ? pred.largo : luzBase,
      precarga,
    };
  }

  if (seleccion.tipo === 'escalera') {
    const pred = resultado.escalera;
    if (!pred) return null;
    return {
      tipo: 'escalera',
      id: 'escalera',
      titulo: 'Escalera',
      subtitulo: `Tramo entre pisos · paño ${pred.panoId}`,
      filas: [
        { etiqueta: 'Huella', valor: `${pred.huella} cm` },
        { etiqueta: 'Contrahuella', valor: `${pred.contrahuella.toFixed(1)} cm` },
        { etiqueta: 'Huellas / contrahuellas', valor: `${pred.huellas} / ${pred.contrahuellas}` },
        { etiqueta: 'Ancho', valor: `${pred.ancho.toFixed(2)} m` },
        { etiqueta: 'Desarrollo', valor: `${pred.desarrollo.toFixed(2)} m` },
        { etiqueta: 'Blondel', valor: `${pred.blondel.toFixed(1)} cm` },
      ],
      regla: pred.regla,
      calculadora: 'escalera',
      calculadoraLabel: CALCULADORA_LABEL.escalera,
      luzSugerida: pred.desarrollo,
      precarga,
    };
  }

  return null;
}
