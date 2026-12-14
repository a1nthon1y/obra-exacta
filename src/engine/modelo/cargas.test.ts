import { describe, expect, it } from 'vitest';
import {
  cargaLosa,
  pesoMuro,
  pesoViga,
  presionAdmisible,
  redondearArriba,
} from './cargas';

describe('cargas del modelo', () => {
  it('usa el peso propio total de E.020 para una losa de 17 cm', () => {
    const piso = cargaLosa(17, 'piso');
    expect(piso.pesoPropio).toBeCloseTo(280, 6);
    expect(piso.muerta).toBeCloseTo(480, 6);
    expect(piso.viva).toBe(200);
    expect(piso.servicio).toBeCloseTo(680, 6);

    const azotea = cargaLosa(17, 'azotea');
    expect(azotea.muerta).toBeCloseTo(380, 6);
    expect(azotea.viva).toBe(100);
    expect(azotea.servicio).toBeCloseTo(480, 6);
  });

  it('cambia el peso propio con el espesor de losa y interpola el valor intermedio', () => {
    expect(cargaLosa(22, 'piso').pesoPropio).toBeCloseTo(320, 6);
    expect(cargaLosa(25, 'piso').pesoPropio).toBeCloseTo(350, 6);
    expect(cargaLosa(30, 'piso').pesoPropio).toBeCloseTo(420, 6);
    expect(cargaLosa(24, 'piso').pesoPropio).toBeCloseTo(340, 6);
  });

  it('calcula el peso propio de vigas y columnas en kg/m', () => {
    expect(pesoViga(13, 25)).toBeCloseTo(78, 6);
    expect(pesoViga(25, 40)).toBeCloseTo(240, 6);
  });

  it('calcula el peso de un muro de soga con acabados', () => {
    // (0.13 × 1800 + 80) × 2.55 = 800.7 kg/m
    expect(pesoMuro(0.13, 2.55)).toBeCloseTo(800.7, 6);
  });

  it('resuelve la presión admisible del suelo', () => {
    expect(presionAdmisible({ suelo: 'blando' })).toBe(0.8);
    expect(presionAdmisible({ suelo: 'intermedio' })).toBe(1.2);
    expect(presionAdmisible({ suelo: 'duro' })).toBe(2.0);
    expect(presionAdmisible({ suelo: 'manual', pa: 1.5 })).toBe(1.5);
    expect(presionAdmisible({ suelo: 'manual' })).toBe(0);
  });

  it('redondea hacia arriba a pasos comerciales sin inflar los exactos', () => {
    expect(redondearArriba(0.501, 0.05)).toBeCloseTo(0.55, 6);
    expect(redondearArriba(0.5, 0.05)).toBeCloseTo(0.5, 6);
    expect(redondearArriba(25, 5)).toBe(25);
    expect(redondearArriba(25.1, 5)).toBe(30);
  });
});
