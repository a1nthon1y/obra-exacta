import { describe, expect, it } from 'vitest';
import { DATOS_CASA_INICIAL } from '../../config/casa';
import { calcularDensidadMuros } from './densidad';

function muro(dir: 'x' | 'y', longitud: number, espesor = 0.13) {
  return { dir, longitud, espesor };
}

describe('densidad de muros E.070 19.2b', () => {
  it('aplica Z·U·S·N / 56 y detecta cuando cumple', () => {
    const datos = {
      ...DATOS_CASA_INICIAL,
      zonaSismica: 2 as const,
      suelo: 'intermedio' as const,
      pisos: 1 as const,
    };
    const densidad = calcularDensidadMuros(datos, 100, [
      muro('x', 10),
      muro('y', 10),
    ]);

    // 0.25 × 1.00 × 1.20 × 1 / 56 = 0.5357 %
    expect(densidad.minimaPct).toBeCloseTo(0.5357, 3);
    expect(densidad.xPct).toBeCloseTo(1.3, 5);
    expect(densidad.yPct).toBeCloseTo(1.3, 5);
    expect(densidad.cumple).toBe(true);
    expect(densidad.cerca).toBe(false);
  });

  it('avisa cuando la densidad queda en la franja del 90 % al 100 %', () => {
    const datos = {
      ...DATOS_CASA_INICIAL,
      zonaSismica: 4 as const,
      suelo: 'blando' as const,
      pisos: 2 as const,
    };
    const densidad = calcularDensidadMuros(datos, 100, [
      muro('x', 13),
      muro('y', 13),
    ]);

    // 0.45 × 1.00 × 1.10 × 2 / 56 = 1.7679 %
    expect(densidad.minimaPct).toBeCloseTo(1.7679, 3);
    expect(densidad.xPct).toBeCloseTo(1.69, 5);
    expect(densidad.cumple).toBe(false);
    expect(densidad.cerca).toBe(true);
  });

  it('no cumple cuando está por debajo del 90 % del mínimo', () => {
    const datos = {
      ...DATOS_CASA_INICIAL,
      zonaSismica: 4 as const,
      suelo: 'blando' as const,
      pisos: 2 as const,
    };
    const densidad = calcularDensidadMuros(datos, 100, [
      muro('x', 5),
      muro('y', 5),
    ]);

    expect(densidad.cumple).toBe(false);
    expect(densidad.cerca).toBe(false);
  });

  it('no cuenta muros menores a 1.2 m', () => {
    const datos = { ...DATOS_CASA_INICIAL, zonaSismica: 2 as const, suelo: 'intermedio' as const };
    const densidad = calcularDensidadMuros(datos, 100, [
      muro('x', 5),
      muro('x', 1.0),
      muro('y', 5),
    ]);

    // Solo el muro de 5 m aporta en X: 5 × 0.13 / 100 = 0.65 %.
    expect(densidad.xPct).toBeCloseTo(0.65, 5);
    expect(densidad.yPct).toBeCloseTo(0.65, 5);
  });
});
