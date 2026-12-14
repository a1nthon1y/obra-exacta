import { describe, expect, it } from 'vitest';
import { DATOS_CASA_INICIAL } from '../../config/casa';
import { crearModelo } from './geometria';
import { predimensionarModelo } from './predimensionar';
import { precargaElemento } from './precarga';

function ejemplo(sistema: 'confinada' | 'porticos' = 'confinada') {
  const modelo = crearModelo({
    ...DATOS_CASA_INICIAL,
    sistema,
    pisos: 2,
    escalera: true,
  });
  return { modelo, resultado: predimensionarModelo(modelo) };
}

describe('precarga exacta de calculadoras desde el modelo', () => {
  it('lleva la geometría y el acero de la losa y la viga', () => {
    const { modelo, resultado } = ejemplo();
    const losa = resultado.losas[0];
    const viga = resultado.vigas[0];

    expect(precargaElemento(modelo, resultado, 'losa', losa.panoId)).toMatchObject({
      etapa: 'losa',
      elementoId: losa.panoId,
      valores: { largo: losa.luz, ancho: losa.ancho, espesor: losa.espesor, fc: modelo.datos.fc },
    });

    expect(precargaElemento(modelo, resultado, 'viga', viga.vigaId)).toMatchObject({
      etapa: 'vigas',
      elementoId: viga.vigaId,
      valores: { b: viga.b, h: viga.h, luz: viga.luz, cant: 1, sis: modelo.datos.sistema },
    });
  });

  it('lleva la sección, altura y acero de la columna', () => {
    const { modelo, resultado } = ejemplo();
    const columna = resultado.columnas[0];

    expect(precargaElemento(modelo, resultado, 'columna', columna.columnaId)).toMatchObject({
      etapa: 'columnas',
      elementoId: columna.columnaId,
      valores: {
        b: columna.b,
        h: columna.h,
        alto: modelo.datos.alturaPiso,
        cant: 1,
        nVar: columna.nVar,
        dVar: columna.dVar,
        dEst: columna.dEst,
      },
    });
  });

  it('lleva longitud, altura y espesor del muro', () => {
    const { modelo, resultado } = ejemplo();
    const muro = resultado.muros[0];

    expect(precargaElemento(modelo, resultado, 'muro', muro.muroId)).toMatchObject({
      etapa: 'muros',
      elementoId: muro.muroId,
      valores: {
        largo: muro.longitud,
        alto: muro.altura,
        ab: Math.round(muro.espesor * 100),
        uso: 'portante',
      },
    });
  });

  it('lleva el ancho y largo del cimiento corrido', () => {
    const { modelo, resultado } = ejemplo();
    const cimiento = resultado.cimientos[0];

    expect(precargaElemento(modelo, resultado, 'cimiento', cimiento.cimientoId)).toMatchObject({
      etapa: 'cimientos',
      elementoId: cimiento.cimientoId,
      valores: {
        largo: cimiento.largo,
        ancho: cimiento.ancho,
        prof: 0.8,
        esp: 0.15,
      },
    });
  });

  it('lleva columna, carga y lado de la zapata aislada', () => {
    const { modelo, resultado } = ejemplo('porticos');
    const cimiento = resultado.cimientos.find(c => c.tipo === 'zapata')!;
    const columna = resultado.columnas.find(c => c.columnaId === cimiento.refId)!;

    expect(precargaElemento(modelo, resultado, 'cimiento', cimiento.cimientoId)).toMatchObject({
      etapa: 'zapata',
      elementoId: cimiento.cimientoId,
      valores: {
        bCol: columna.b,
        hCol: columna.h,
        carga: cimiento.carga,
        suelo: modelo.datos.suelo,
        espesor: 40,
        cant: 1,
      },
    });
  });

  it('lleva altura, ancho, huella y lanza de la escalera', () => {
    const { modelo, resultado } = ejemplo();
    const escalera = resultado.escalera!;

    expect(precargaElemento(modelo, resultado, 'escalera', 'escalera')).toMatchObject({
      etapa: 'escalera',
      elementoId: 'escalera',
      valores: {
        altura: escalera.altura,
        ancho: escalera.ancho,
        huella: escalera.huella,
        lanza: escalera.lanzamiento,
      },
    });
  });

  it('devuelve null para un id que no existe', () => {
    const { modelo, resultado } = ejemplo();
    expect(precargaElemento(modelo, resultado, 'viga', 'VX-99-99')).toBeNull();
    expect(precargaElemento(modelo, resultado, 'escalera', 'otra')).toBeNull();
  });
});
