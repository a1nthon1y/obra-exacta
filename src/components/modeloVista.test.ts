import { describe, expect, it } from 'vitest';
import { DATOS_CASA_INICIAL } from '../config/casa';
import { crearModelo } from '../engine/modelo/geometria';
import { predimensionarModelo } from '../engine/modelo/predimensionar';
import {
  aBorrador,
  contarChequeos,
  desdeBorrador,
  filasResumen,
  textoIngeniero,
} from './modeloVista';

function modeloEjemplo() {
  const modelo = crearModelo({
    ...DATOS_CASA_INICIAL,
    largo: 8,
    ancho: 8,
    pisos: 2,
    escalera: false,
  });
  return { modelo, resultado: predimensionarModelo(modelo) };
}

describe('tablero del modelo de casa', () => {
  it('convierte los datos del modelo a campos de texto y vuelve sin perder nada', () => {
    const borrador = aBorrador(DATOS_CASA_INICIAL);
    const parseado = desdeBorrador(borrador);

    expect(parseado.errores).toEqual([]);
    expect(parseado.datos).toMatchObject({
      nombre: DATOS_CASA_INICIAL.nombre,
      pisos: DATOS_CASA_INICIAL.pisos,
      largo: DATOS_CASA_INICIAL.largo,
      ancho: DATOS_CASA_INICIAL.ancho,
      nPanosX: DATOS_CASA_INICIAL.nPanosX,
      nPanosY: DATOS_CASA_INICIAL.nPanosY,
      suelo: DATOS_CASA_INICIAL.suelo,
    });
  });

  it('no genera modelo con un campo vacío y devuelve un mensaje de obra', () => {
    const borrador = { ...aBorrador(DATOS_CASA_INICIAL), largo: '' };
    const parseado = desdeBorrador(borrador);

    expect(parseado.datos).toBeUndefined();
    expect(parseado.errores.join(' ')).toMatch(/largo/i);
  });

  it('exige q_adm cuando el suelo es manual', () => {
    const borrador = { ...aBorrador(DATOS_CASA_INICIAL), suelo: 'manual' as const, pa: '' };
    const parseado = desdeBorrador(borrador);

    expect(parseado.datos).toBeUndefined();
    expect(parseado.errores.join(' ')).toMatch(/presión admisible/i);
  });
});

describe('resumen del modelo', () => {
  it('agrupa losas, vigas, columnas, muros y cimientos sin repetir secciones', () => {
    const { resultado } = modeloEjemplo();
    const filas = filasResumen(resultado);
    const porId = new Map(filas.map(f => [f.id, f]));

    expect(porId.get('losas')?.valor).toContain('17 cm');
    expect(porId.get('losas')?.cantidad).toBe('4 paños');
    expect(porId.get('vigas')?.valor).toContain('13×20');
    expect(porId.get('vigas')?.cantidad).toBe('12 vigas · 12 soleras');
    expect(porId.get('columnas')?.valor).toContain('13×25');
    expect(porId.get('columnas')?.cantidad).toBe('9 columnas');
    expect(porId.get('muros')?.cantidad).toBe('12 muros · 48.0 m netos');
    expect(porId.get('cimientos')?.valor).toContain('corrido');
  });

  it('incluye la densidad de muros E.070 en el resumen de confinada', () => {
    const { resultado } = modeloEjemplo();
    const filas = filasResumen(resultado, DATOS_CASA_INICIAL);
    const densidad = filas.find(f => f.id === 'densidad');

    expect(densidad?.valor).toMatch(/X .*% · Y .*%/);
    expect(densidad?.cantidad).toMatch(/mín\. E\.070/);
  });

  it('cuenta los chequeos por estado', () => {
    const { resultado } = modeloEjemplo();
    const conteo = contarChequeos(resultado.chequeos);

    expect(conteo.ok + conteo.warn + conteo.bad + conteo.info).toBe(resultado.chequeos.length);
    expect(conteo.bad).toBe(0);
    const densidad = resultado.chequeos.find(c => c.id === 'densidad-muros');
    expect(densidad?.estado).toBe('ok');
    expect(densidad?.detalle).toMatch(/E\.070/);
  });

  it('arma un texto completo para llevar al ingeniero', () => {
    const { resultado } = modeloEjemplo();
    const texto = textoIngeniero(DATOS_CASA_INICIAL, resultado);

    expect(texto).toContain('DATOS PARA MI INGENIERO');
    expect(texto).toContain('MEDIDAS PREDIMENSIONADAS');
    expect(texto).toContain('CARGAS ESTIMADAS');
    expect(texto).toContain('Desglose (t)');
    expect(texto).toContain('Losa muerta (E.020 + acabados + tabiques)');
    expect(texto).toContain('Densidad de muros');
    expect(texto).toMatch(/mín\. E\.070/);
    expect(texto).toContain('CHECKLIST PARA LA REVISIÓN');
    expect(texto).toContain('Sismo: cortante basal, derivas y torsión (E.030)');
    expect(texto).toMatch(/NO es un diseño estructural/i);
    expect(texto).toContain(resultado.reglasVersion);
  });
});
