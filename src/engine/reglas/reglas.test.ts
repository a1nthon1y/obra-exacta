import { describe, expect, it } from 'vitest';
import {
  CARGA,
  COLUMNA,
  ENVOLVENTE,
  ESCALERA,
  LOSA,
  MURO,
  SISMO,
  VERSION_REGLAS,
  metadatos,
  regla,
  validarReglas,
} from './reglas';

describe('matriz de reglas estructurales', () => {
  it('todas las reglas tienen valor, unidad, fuente, norma y estado', () => {
    expect(validarReglas()).toEqual([]);
  });

  it('declara una versión y una envolvente explícita', () => {
    expect(VERSION_REGLAS).toMatch(/^\d{4}\.\d{2}-/);
    expect(ENVOLVENTE.pisosMaximos).toBe(2);
    expect(ENVOLVENTE.alturaPisoMinima).toBe(2.2);
    expect(ENVOLVENTE.alturaPisoMaxima).toBe(4.0);
  });

  it('usa las cargas vivas de E.020', () => {
    expect(CARGA.vivaVivienda).toBe(200);
    expect(CARGA.vivaEscalera).toBe(300);
    expect(CARGA.vivaAzotea).toBe(100);
  });

  it('respeta los mínimos de E.070 y A.020', () => {
    expect(MURO.esbeltezMaxima).toBe(20);
    expect(COLUMNA.bMinimaConfinada).toBe(13);
    expect(COLUMNA.hMinimaConfinada).toBe(25);
    expect(ESCALERA.huellaMinima).toBe(25);
    expect(ESCALERA.contrahuellaMaxima).toBe(18);
  });

  it('usa los factores Z, U y S de E.030 2018', () => {
    expect(SISMO.zonaZ.find(f => f.zona === 1)?.z).toBe(0.10);
    expect(SISMO.zonaZ.find(f => f.zona === 4)?.z).toBe(0.45);
    expect(SISMO.factorUsoVivienda).toBe(1.0);
    expect(SISMO.factorSuelo['2'].S2).toBe(1.20);
    expect(SISMO.factorSuelo['4'].S3).toBe(1.10);
  });

  it('ordena la tabla de losas de menor a mayor luz', () => {
    const luces = LOSA.espesores.map(f => f.luzMax);
    expect(luces).toEqual([...luces].sort((a, b) => a - b));
    expect(LOSA.espesores[0].esp).toBe(17);
  });

  it('expone la fuente de cada regla para que un ingeniero la revise', () => {
    const m = metadatos('viga.divisorDeflexionConfinada');
    expect(m.fuente).toMatch(/deflexion/i);
    expect(m.norma).toMatch(/E\.060/);
    expect(['por-validar', 'validado']).toContain(m.estado);
  });

  it('falla fuerte si se pide una regla inexistente', () => {
    expect(() => regla('no.existe')).toThrow(/no encontrada/i);
  });
});
