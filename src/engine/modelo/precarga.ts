/**
 * Datos exactos del elemento seleccionado en el modelo para abrir su
 * calculadora de materiales ya llena. Es un objeto efímero: la página lo
 * mantiene en memoria y no se guarda en localStorage.
 */

import { MURO, regla } from '../reglas/reglas';
import type { DatosCasa, ModeloEstructural, ResultadoModelo } from './tipos';

type Fc = DatosCasa['fc'];
type Sistema = DatosCasa['sistema'];

export type TipoElementoPrecarga =
  | 'losa'
  | 'viga'
  | 'columna'
  | 'muro'
  | 'cimiento'
  | 'escalera';

export type PrecargaCalculadora =
  | {
      etapa: 'losa';
      elementoId: string;
      etiqueta: string;
      valores: {
        largo: number;
        ancho: number;
        espesor: number;
        fc: Fc;
      };
    }
  | {
      etapa: 'vigas';
      elementoId: string;
      etiqueta: string;
      valores: {
        b: number;
        h: number;
        luz: number;
        cant: number;
        sis: Sistema;
        tipoViga?: 'solera' | 'viga';
        espesorLosa?: number;
        fc: Fc;
        rec: number;
      };
    }
  | {
      etapa: 'columnas';
      elementoId: string;
      etiqueta: string;
      valores: {
        b: number;
        h: number;
        alto: number;
        cant: number;
        nVar: number;
        dVar: string;
        dEst: string;
        sis: Sistema;
        fc: Fc;
      };
    }
  | {
      etapa: 'muros';
      elementoId: string;
      etiqueta: string;
      valores: {
        largo: number;
        alto: number;
        aberturas?: number;
        uso: 'portante' | 'tabique';
        aparejo: 'soga' | 'cabeza' | 'canto';
        ladrillo: 'kk18' | 'pand';
        lb: number;
        ab: number;
        hb: number;
      };
    }
  | {
      etapa: 'cimientos';
      elementoId: string;
      etiqueta: string;
      valores: {
        largo: number;
        ancho: number;
        prof: number;
        esp: number;
      };
    }
  | {
      etapa: 'zapata';
      elementoId: string;
      etiqueta: string;
      valores: {
        bCol: number;
        hCol: number;
        carga: number;
        suelo: DatosCasa['suelo'];
        pa: number;
        espesor: number;
        dVar: string;
        fc: Fc;
        cant: number;
      };
    }
  | {
      etapa: 'escalera';
      elementoId: string;
      etiqueta: string;
      valores: {
        altura: number;
        ancho: number;
        huella: number;
        lanza: number;
        fc: Fc;
      };
    };

const num = (valor: number, decimales = 2): string =>
  String(Number(valor.toFixed(decimales)));

/**
 * Construye la precarga de una calculadora a partir del elemento del modelo.
 * Devuelve null si el id no corresponde a un elemento de ese tipo.
 */
export function precargaElemento(
  modelo: ModeloEstructural,
  resultado: ResultadoModelo,
  tipo: TipoElementoPrecarga,
  id: string,
): PrecargaCalculadora | null {
  const datos = modelo.datos;

  if (tipo === 'losa') {
    const pred = resultado.losas.find(l => l.panoId === id);
    if (!pred) return null;
    return {
      etapa: 'losa',
      elementoId: pred.panoId,
      etiqueta: `Losa ${pred.panoId} · ${num(pred.luz)} × ${num(pred.ancho)} m · ${pred.espesor} cm`,
      valores: {
        largo: pred.luz,
        ancho: pred.ancho,
        espesor: pred.espesor,
        fc: datos.fc,
      },
    };
  }

  if (tipo === 'viga') {
    const pred = resultado.vigas.find(v => v.vigaId === id);
    if (!pred) return null;
    const esSolera = pred.tipo === 'solera';
    // Mismo espesor de losa de referencia que usa el metrado del modelo para
    // que el concreto y el encofrado coincidan en el flujo modelo → calculadora.
    const espesorLosa = Math.max(0, ...resultado.losas.map(l => l.espesor));
    return {
      etapa: 'vigas',
      elementoId: pred.vigaId,
      etiqueta: `${esSolera ? 'Solera' : 'Viga'} ${pred.vigaId} · ${pred.b} × ${pred.h} cm · luz ${num(pred.luz)} m`,
      valores: {
        b: pred.b,
        h: pred.h,
        luz: pred.luz,
        cant: 1,
        sis: datos.sistema,
        tipoViga: pred.tipo,
        espesorLosa,
        fc: datos.fc,
        rec: regla<number>('viga.recubrimiento'),
      },
    };
  }

  if (tipo === 'columna') {
    const pred = resultado.columnas.find(c => c.columnaId === id);
    if (!pred) return null;
    return {
      etapa: 'columnas',
      elementoId: pred.columnaId,
      etiqueta: `Columna ${pred.columnaId} · ${pred.b} × ${pred.h} cm · ${num(datos.alturaPiso)} m`,
      valores: {
        b: pred.b,
        h: pred.h,
        alto: datos.alturaPiso,
        cant: 1,
        nVar: pred.nVar,
        dVar: pred.dVar,
        dEst: pred.dEst,
        sis: datos.sistema,
        fc: datos.fc,
      },
    };
  }

  if (tipo === 'muro') {
    const pred = resultado.muros.find(m => m.muroId === id);
    if (!pred) return null;
    const vano = pred.vano ?? 0;
    const aberturas = vano * Math.min(pred.altura, MURO.altoVanoAsumido);
    const detalleVano = vano > 0 ? ` · vano ${num(vano)} m` : '';
    return {
      etapa: 'muros',
      elementoId: pred.muroId,
      etiqueta: `Muro ${pred.muroId} · ${num(pred.longitud)} × ${num(pred.altura)} m · ${Math.round(pred.espesor * 100)} cm${detalleVano}`,
      valores: {
        largo: pred.longitud,
        alto: pred.altura,
        aberturas,
        uso: datos.sistema === 'confinada' ? 'portante' : 'tabique',
        aparejo: 'soga',
        ladrillo: 'kk18',
        lb: 24,
        ab: Math.round(pred.espesor * 100) || 13,
        hb: 9,
      },
    };
  }

  if (tipo === 'cimiento') {
    const pred = resultado.cimientos.find(c => c.cimientoId === id);
    if (!pred) return null;

    if (pred.tipo === 'corrido') {
      return {
        etapa: 'cimientos',
        elementoId: pred.cimientoId,
        etiqueta: `Cimiento ${pred.cimientoId} · ${num(pred.largo ?? 0)} m de largo · ${num(pred.ancho)} m de ancho`,
        valores: {
          largo: pred.largo ?? 0,
          ancho: pred.ancho,
          prof: regla<number>('cimiento.profundidadMinima'),
          esp: regla<number>('cimiento.sobrecimiento'),
        },
      };
    }

    const columna = resultado.columnas.find(c => c.columnaId === pred.refId);
    return {
      etapa: 'zapata',
      elementoId: pred.cimientoId,
      etiqueta: `Zapata ${pred.cimientoId} · ${num(pred.ancho)} m de lado · ${num(pred.carga)} t`,
      valores: {
        bCol: columna?.b ?? 30,
        hCol: columna?.h ?? 30,
        carga: pred.carga,
        suelo: datos.suelo,
        pa: pred.pa,
        espesor: regla<number>('cimiento.espesorZapata') * 100,
        dVar: columna?.dVar ?? '5/8',
        fc: datos.fc,
        cant: 1,
      },
    };
  }

  if (tipo === 'escalera') {
    const pred = resultado.escalera;
    if (!pred || id !== 'escalera') return null;
    return {
      etapa: 'escalera',
      elementoId: 'escalera',
      etiqueta: `Escalera · ${num(pred.altura)} m de altura · ${num(pred.ancho)} m de ancho · huella ${pred.huella} cm`,
      valores: {
        altura: pred.altura,
        ancho: pred.ancho,
        huella: pred.huella,
        lanza: pred.lanzamiento,
        fc: datos.fc,
      },
    };
  }

  return null;
}
