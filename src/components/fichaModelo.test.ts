import { describe, expect, it } from 'vitest';
import { DATOS_CASA_INICIAL } from '../config/casa';
import { crearModelo } from '../engine/modelo/geometria';
import { predimensionarModelo } from '../engine/modelo/predimensionar';
import { fichaElemento } from './fichaModelo';
import type { SeleccionElemento } from './fichaModelo';

function ejemplo(sistema: 'confinada' | 'porticos' = 'confinada') {
  const modelo = crearModelo({ ...DATOS_CASA_INICIAL, sistema });
  return { modelo, resultado: predimensionarModelo(modelo) };
}

describe('ficha de elemento del modelo', () => {
  it('arma la ficha de los seis tipos de elemento', () => {
    const { modelo, resultado } = ejemplo();
    const selecciones: SeleccionElemento[] = [
      { tipo: 'losa', id: resultado.losas[0].panoId },
      { tipo: 'viga', id: resultado.vigas[0].vigaId },
      { tipo: 'columna', id: resultado.columnas[0].columnaId },
      { tipo: 'muro', id: resultado.muros[0].muroId },
      { tipo: 'cimiento', id: resultado.cimientos[0].cimientoId },
      { tipo: 'escalera', id: 'escalera' },
    ];

    for (const seleccion of selecciones) {
      const ficha = fichaElemento(modelo, resultado, seleccion);
      expect(ficha, seleccion.tipo).not.toBeNull();
      expect(ficha!.filas.length).toBeGreaterThan(0);
      expect(ficha!.regla.length).toBeGreaterThan(0);
      expect(ficha!.calculadora).toBeTruthy();
      expect(ficha!.luzSugerida).toBeGreaterThan(0);
      expect(ficha!.precarga.etapa).toBe(ficha!.calculadora);
    }
  });

  it('abre la calculadora correcta para cimiento corrido y zapata', () => {
    const confinada = ejemplo('confinada');
    const corrido = fichaElemento(confinada.modelo, confinada.resultado, {
      tipo: 'cimiento',
      id: confinada.resultado.cimientos[0].cimientoId,
    });
    expect(corrido?.calculadora).toBe('cimientos');

    const porticos = ejemplo('porticos');
    const zapata = fichaElemento(porticos.modelo, porticos.resultado, {
      tipo: 'cimiento',
      id: porticos.resultado.cimientos[0].cimientoId,
    });
    expect(zapata?.calculadora).toBe('zapata');
  });

  it('incluye la precarga exacta del elemento seleccionado', () => {
    const { modelo, resultado } = ejemplo();
    const viga = resultado.vigas[0];
    const ficha = fichaElemento(modelo, resultado, { tipo: 'viga', id: viga.vigaId });

    expect(ficha).not.toBeNull();
    expect(ficha!.precarga).toMatchObject({
      etapa: 'vigas',
      elementoId: viga.vigaId,
      valores: { b: viga.b, h: viga.h, luz: viga.luz, cant: 1 },
    });
  });

  it('devuelve null si el elemento ya no existe', () => {
    const { modelo, resultado } = ejemplo();
    expect(fichaElemento(modelo, resultado, { tipo: 'viga', id: 'VX-99-99' })).toBeNull();
    expect(fichaElemento(modelo, resultado, { tipo: 'escalera', id: 'escalera' })).not.toBeNull();
  });
});