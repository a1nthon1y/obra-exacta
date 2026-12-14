import { describe, expect, it } from 'vitest';
import { DATOS_CASA_INICIAL } from '../../config/casa';
import {
  escenariosDisponibles,
  ejecutarEscenario,
  medidasResultado,
} from './escenarios';
import { crearModelo } from './geometria';
import { predimensionarModelo } from './predimensionar';

describe('escenarios ¿qué cambia si…?', () => {
  it('propone cambios con sentido para una casa de un piso', () => {
    const ids = escenariosDisponibles(DATOS_CASA_INICIAL).map(e => e.id);
    expect(ids).toContain('piso-extra');
    expect(ids).toContain('porticos');
    expect(ids).toContain('suelo-mas-blando');
    expect(ids).toContain('menos-panos-x');
    expect(ids).toContain('planta-mas-larga');
  });

  it('un piso más aumenta la carga total y conserva el mismo motor', () => {
    const base = medidasResultado(predimensionarModelo(crearModelo(DATOS_CASA_INICIAL)));
    const escenario = ejecutarEscenario(DATOS_CASA_INICIAL, { pisos: 2 });

    expect(escenario.ok).toBe(true);
    if (!escenario.ok) return;
    expect(escenario.datos.pisos).toBe(2);
    expect(escenario.medidas.cargaServicioT).toBeGreaterThan(base.cargaServicioT);
    expect(escenario.resultado.cargas.areaConstruida).toBe(
      DATOS_CASA_INICIAL.largo * DATOS_CASA_INICIAL.ancho * 2,
    );
  });

  it('un paño menos en X reduce columnas y vigas', () => {
    const base = medidasResultado(predimensionarModelo(crearModelo(DATOS_CASA_INICIAL)));
    const escenario = ejecutarEscenario(DATOS_CASA_INICIAL, {
      nPanosX: 1,
      ejesX: undefined,
    });

    expect(escenario.ok).toBe(true);
    if (!escenario.ok) return;
    expect(escenario.medidas.numeroColumnas).toBeLessThan(base.numeroColumnas);
    expect(escenario.datos.nPanosX).toBe(1);
  });

  it('cambiar a pórticos activa la derivación a ingeniero', () => {
    const escenario = ejecutarEscenario(DATOS_CASA_INICIAL, { sistema: 'porticos' });

    expect(escenario.ok).toBe(true);
    if (!escenario.ok) return;
    expect(escenario.medidas.requiereIngeniero).toBe(true);
    expect(escenario.medidas.motivo.length).toBeGreaterThan(0);
  });

  it('un suelo más blando activa el aviso de ingeniero y ensancha la cimentación', () => {
    const base = medidasResultado(predimensionarModelo(crearModelo(DATOS_CASA_INICIAL)));
    const escenario = ejecutarEscenario(DATOS_CASA_INICIAL, { suelo: 'blando', pa: undefined });

    expect(escenario.ok).toBe(true);
    if (!escenario.ok) return;
    expect(escenario.medidas.requiereIngeniero).toBe(true);
    expect(escenario.medidas.cimientoAnchoM).toBeGreaterThanOrEqual(base.cimientoAnchoM);
  });

  it('rechaza con mensaje claro un escenario fuera de la envolvente', () => {
    const escenario = ejecutarEscenario(DATOS_CASA_INICIAL, { pisos: 3 as 1 | 2 });

    expect(escenario.ok).toBe(false);
    if (escenario.ok) return;
    expect(escenario.error).toContain('1 o 2 pisos');
  });
});
