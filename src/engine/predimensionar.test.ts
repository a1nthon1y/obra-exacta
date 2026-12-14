import { describe, expect, it } from 'vitest';
import { calcular } from './calc';
import {
  CONTEXTO_PREDIMENSION_INICIAL,
  derivarCantidades,
  predimensionarCimiento,
  predimensionarColumna,
  predimensionarEscalera,
  predimensionarLosa,
  predimensionarMuro,
  predimensionarViga,
  predimensionarZapata,
} from './predimensionar';
import type { ContextoPredimension } from './predimensionar';
import type { ParamsCalculo, ResultadoCalculo } from './types';

/**
 * Reglas del predimensionado. Además de los valores esperados, estos tests
 * protegen el invariante de seguridad: si el motor dice que la medida es
 * usual (`requiereIngeniero === false`), correr la calculadora real con esas
 * medidas no debe producir ningún aviso `bad`.
 */

const CASA: ContextoPredimension = {
  ...CONTEXTO_PREDIMENSION_INICIAL,
  pisos: 2,
  luz: 4,
  alturaPiso: 2.8,
  suelo: 'intermedio',
};

function calculo(id: string, params: ParamsCalculo): ResultadoCalculo {
  const r = calcular(id, params);
  if ('error' in r) throw new Error(`${id}: ${r.error}`);
  return r;
}

function avisosRojos(r: ResultadoCalculo): string[] {
  return r.avisos.filter(a => a.n === 'bad').map(a => a.t);
}

describe('predimensionado de viga', () => {
  it('en confinada parte del ancho del muro y de L/16 para no contradecir la calculadora', () => {
    const v = predimensionarViga({ contexto: CASA });
    expect(v.b).toBe(13);
    expect(v.h).toBe(25); // luz 4 m → 400/16 = 25
    expect(v.nSup).toBe(2);
    expect(v.nInf).toBe(2);
    expect(v.requiereIngeniero).toBe(false);
  });

  it('crece el peralte con la luz', () => {
    const v = predimensionarViga({ contexto: { ...CASA, luz: 4.6 } });
    expect(v.h).toBe(30);
    expect(v.dSup).toBe('1/2');
  });

  it('en pórticos no propone una solera: exige ingeniero', () => {
    const v = predimensionarViga({ contexto: { ...CASA, sistema: 'porticos' } });
    expect(v.requiereIngeniero).toBe(true);
    expect(v.motivo).toMatch(/pórticos/i);
  });

  it('una luz mayor a 5 m queda fuera de la envolvente', () => {
    const v = predimensionarViga({ contexto: { ...CASA, luz: 5.4 } });
    expect(v.requiereIngeniero).toBe(true);
  });
});

describe('predimensionado de losa aligerada', () => {
  it('usa la tabla de espesor por luz de vigueta', () => {
    expect(predimensionarLosa({ contexto: CASA, largo: 4, ancho: 8 }).espesor).toBe(17);
    expect(predimensionarLosa({ contexto: CASA, largo: 5, ancho: 8 }).espesor).toBe(22);
    expect(predimensionarLosa({ contexto: CASA, largo: 6, ancho: 8 }).espesor).toBe(25);
  });

  it('pide ingeniero cuando la luz de vigueta pasa de 7.5 m', () => {
    const l = predimensionarLosa({ contexto: CASA, largo: 8, ancho: 8 });
    expect(l.requiereIngeniero).toBe(true);
  });
});

describe('predimensionado de muro', () => {
  it('propone muro de soga con King Kong 18 huecos', () => {
    const m = predimensionarMuro({ contexto: CASA, alto: 2.5 });
    expect(m.aparejo).toBe('soga');
    expect(m.ladrillo).toBe('kk18');
    expect(m.ab).toBe(13);
    expect(m.junta).toBe(1.5);
    expect(m.requiereIngeniero).toBe(false);
  });

  it('rechaza una altura que supere la esbeltez 20 de E.070', () => {
    const m = predimensionarMuro({ contexto: CASA, alto: 2.8 });
    expect(m.requiereIngeniero).toBe(true);
    expect(m.motivo).toMatch(/esbeltez/i);
  });
});

describe('predimensionado de cimiento corrido', () => {
  it('nunca baja el ancho mínimo de 0.50 m de la calculadora', () => {
    const c = predimensionarCimiento({ contexto: CASA, largo: 30 });
    expect(c.ancho).toBeGreaterThanOrEqual(0.5);
    expect(c.prof).toBe(0.8);
    expect(c.requiereIngeniero).toBe(false);
  });

  it('con suelo blando exige estudio de suelos', () => {
    const c = predimensionarCimiento({ contexto: { ...CASA, suelo: 'blando' }, largo: 30 });
    expect(c.requiereIngeniero).toBe(true);
    expect(c.motivo).toMatch(/estudio/i);
  });

  it('en pórticos deriva a zapata aislada', () => {
    const c = predimensionarCimiento({ contexto: { ...CASA, sistema: 'porticos' }, largo: 30 });
    expect(c.requiereIngeniero).toBe(true);
    expect(c.motivo).toMatch(/zapata/i);
  });
});

describe('predimensionado de escalera', () => {
  it('cumple contrahuella máxima y Blondel', () => {
    const e = predimensionarEscalera({ contexto: CASA, ancho: 0.9 });
    expect(e.contrahuella).toBeLessThanOrEqual(18);
    expect(e.huella).toBeGreaterThanOrEqual(25);
    expect(2 * e.contrahuella + e.huella).toBeGreaterThanOrEqual(60);
    expect(2 * e.contrahuella + e.huella).toBeLessThanOrEqual(64);
    expect(e.requiereIngeniero).toBe(false);
  });

  it('más de 3.5 m en un tramo se deriva a dos tramos', () => {
    const e = predimensionarEscalera({ contexto: { ...CASA, alturaPiso: 3.8 } });
    expect(e.requiereIngeniero).toBe(true);
  });
});

describe('predimensionado de columna y zapata', () => {
  it('reutiliza las reglas que ya tenía la app', () => {
    const c = predimensionarColumna(CASA);
    expect(c.b).toBe(13);
    expect(c.h).toBe(25);
    expect(c.requiereIngeniero).toBe(false);

    const z = predimensionarZapata({ contexto: CASA, pos: 'esquina' });
    expect(z.lado).toBeGreaterThan(0);
    expect(z.espesorCm).toBeGreaterThan(0);
    expect(z.requiereIngeniero).toBe(false);
  });
});

describe('cantidades derivadas de la planta', () => {
  it('cuenta columnas y vigas por ejes', () => {
    const c = derivarCantidades({ largo: 10, ancho: 8, nPanosX: 2, nPanosY: 1 });
    expect(c.columnas).toBe(6);  // (2+1) × (1+1)
    expect(c.vigas).toBe(7);     // 3×1 + 2×2
    expect(c.m2Losa).toBe(80);
    expect(c.mlMuro).toBe(36);
    expect(c.mlCimiento).toBe(36);
  });
});

describe('invariante: la app no sugiere una medida que ella misma marca en rojo', () => {
  it('columna de confinada', () => {
    const s = predimensionarColumna(CASA);
    const r = calculo('columnas', {
      b: s.b, h: s.h, alto: 2.5, cant: 6,
      nVar: s.nVar, dVar: s.dVar, dEst: s.dEst,
      rec: 2, fc: 210, sis: 'confinada',
    });
    expect(avisosRojos(r)).toEqual([]);
  });

  it('viga de confinamiento', () => {
    const s = predimensionarViga({ contexto: CASA });
    const r = calculo('vigas', {
      b: s.b, h: s.h, luz: CASA.luz, cant: 4,
      nSup: s.nSup, dSup: s.dSup, nInf: s.nInf, dInf: s.dInf,
      dEst: s.dEst, rec: s.rec, fc: 210, sis: 'confinada', espesorLosa: 0,
    });
    expect(avisosRojos(r)).toEqual([]);
  });

  it('losa aligerada', () => {
    const s = predimensionarLosa({ contexto: CASA, largo: 4, ancho: 3.5 });
    const r = calculo('losa', {
      largo: 4, ancho: 3.5, espesor: s.espesor, fc: 210,
      nInf: s.nInf, dInf: s.dInf, nBast: s.nBast, dBast: s.dBast,
    });
    expect(avisosRojos(r)).toEqual([]);
  });

  it('muro portante', () => {
    const s = predimensionarMuro({ contexto: CASA, alto: 2.5 });
    const r = calculo('muros', {
      largo: 10, alto: s.alto, aberturas: 0,
      aparejo: s.aparejo, ladrillo: s.ladrillo,
      lb: s.lb, ab: s.ab, hb: s.hb, junta: s.junta,
      desL: 5, desM: 10, mezcla: s.mezcla, uso: s.uso,
    });
    expect(avisosRojos(r)).toEqual([]);
  });

  it('cimiento corrido', () => {
    const s = predimensionarCimiento({ contexto: CASA, largo: 30 });
    const r = calculo('cimientos', {
      largo: 30, ancho: s.ancho, prof: s.prof,
      esp: s.esp, alto: s.alto, altoCimiento: s.altoCimiento,
    });
    expect(avisosRojos(r)).toEqual([]);
  });

  it('escalera', () => {
    const s = predimensionarEscalera({ contexto: CASA, ancho: 0.9 });
    const r = calculo('escalera', {
      altura: s.altura, ancho: s.ancho, huella: s.huella, lanza: s.lanza, fc: 210,
    });
    expect(avisosRojos(r)).toEqual([]);
  });
});
