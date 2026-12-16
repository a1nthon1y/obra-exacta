import { describe, expect, it } from 'vitest';
import { calcular } from '../calc';
import type { ResultadoCalculo } from '../types';
import { cargaLosa } from './cargas';
import { crearModelo } from './geometria';
import { predimensionarModelo } from './predimensionar';
import { verificarModelo } from './verificar';
import type { DatosCasa, ModeloEstructural, ResultadoModelo } from './tipos';

const BASE: DatosCasa = {
  nombre: 'Casa de prueba',
  pisos: 2,
  sistema: 'confinada',
  largo: 8,
  ancho: 10,
  nPanosX: 2,
  nPanosY: 2,
  alturaPiso: 2.8,
  suelo: 'intermedio',
  zonaSismica: 2,
  escalera: false,
  fc: 210,
  fy: 4200,
};

function correr(datos: Partial<DatosCasa> = {}): {
  modelo: ModeloEstructural;
  resultado: ResultadoModelo;
} {
  const modelo = crearModelo({ ...BASE, ...datos });
  return { modelo, resultado: predimensionarModelo(modelo) };
}

function rojos(resultado: ResultadoModelo) {
  return resultado.chequeos.filter(c => c.estado === 'bad');
}

function calculoSinRojos(id: string, params: Parameters<typeof calcular>[1]): ResultadoCalculo {
  const r = calcular(id, params);
  if ('error' in r) throw new Error(`${id}: ${r.error}`);
  expect(r.avisos.filter(a => a.n === 'bad')).toEqual([]);
  return r;
}

describe('predimensionado del sistema completo', () => {
  it('una casa típica de 8×8 y 2 pisos no requiere ingeniero', () => {
    const { resultado } = correr({ largo: 8, ancho: 8 });

    expect(resultado.requiereIngeniero).toBe(false);
    expect(rojos(resultado)).toEqual([]);
    expect(resultado.losas.every(l => l.espesor === 17)).toBe(true);
    expect(resultado.vigas.every(v => v.tipo === 'solera' && v.b === 13 && v.h === 20)).toBe(true);
    expect(resultado.columnas.every(c => c.b === 13 && c.h === 25)).toBe(true);
    expect(resultado.cimientos.every(c => c.ancho >= 0.5)).toBe(true);
    expect(resultado.iteraciones).toBe(1);
  });

  it('calcula la densidad de muros con la fórmula 19.2b de E.070', () => {
    const { resultado } = correr({ largo: 8, ancho: 8 });

    const densidad = resultado.chequeos.find(c => c.id === 'densidad-muros');
    expect(densidad?.estado).toBe('ok');
    expect(densidad?.detalle).toMatch(/mínimo/i);
    expect(densidad?.detalle).toMatch(/Z=0\.25/);
    expect(resultado.cargas.densidadMurosX).toBeGreaterThan(0);
    expect(resultado.cargas.densidadMurosY).toBeGreaterThan(0);
  });

  it('marca como rojo una densidad de muros insuficiente', () => {
    const { modelo, resultado } = correr({ largo: 8, ancho: 8 });
    const muroX = resultado.muros.find(m => m.dir === 'x')!;
    const muroY = resultado.muros.find(m => m.dir === 'y')!;

    const chequeos = verificarModelo(modelo, {
      losas: resultado.losas,
      vigas: resultado.vigas,
      columnas: resultado.columnas,
      muros: [
        { ...muroX, longitud: 3 },
        { ...muroY, longitud: 3 },
      ],
      cimientos: resultado.cimientos,
      escalera: resultado.escalera,
    });
    const densidad = chequeos.find(c => c.id === 'densidad-muros');

    expect(densidad?.estado).toBe('bad');
    expect(densidad?.detalle).toMatch(/No cumple/i);
  });

  it('con paños de 4×5 las soleras no usan L/16 y la columna sube por la luz de 5 m', () => {
    const { resultado } = correr(); // 8×10, paños 4×5

    const vigasY = resultado.vigas.filter(v => v.dir === 'y');
    const vigasX = resultado.vigas.filter(v => v.dir === 'x');

    // Con muro activo en todos los tramos, las vigas son soleras E.070:
    // se rigen por el espesor de losa (17 cm → 20 cm), no por L/16.
    expect(vigasY.every(v => v.tipo === 'solera' && v.b === 13 && v.h === 20)).toBe(true);
    expect(vigasX.every(v => v.tipo === 'solera' && v.b === 13 && v.h === 20)).toBe(true);
    expect(resultado.columnas.every(c => c.b === 13 && c.h === 30)).toBe(true);
    expect(resultado.requiereIngeniero).toBe(false);
    expect(rojos(resultado)).toEqual([]);
  });

  it('un paño de 5×5 usa losa de 22 cm y soleras de 13×25', () => {
    const { resultado } = correr({ largo: 5, ancho: 5, nPanosX: 1, nPanosY: 1 });

    expect(resultado.losas[0].espesor).toBe(22);
    expect(resultado.vigas.every(v => v.tipo === 'solera' && v.b === 13 && v.h === 25)).toBe(true);
    expect(resultado.columnas.every(c => c.h === 30)).toBe(true);
    expect(resultado.requiereIngeniero).toBe(false);
  });

  it('avisa cuando una losa de 22 cm queda cerca del límite de 5.5 m', () => {
    const cerca = correr({ largo: 5.25, ancho: 5.25, nPanosX: 1, nPanosY: 1 });
    const chequeo = cerca.resultado.chequeos.find(c => c.id.startsWith('losa-'));

    expect(cerca.resultado.losas[0].espesor).toBe(22);
    expect(chequeo?.estado).toBe('warn');
    expect(chequeo?.detalle).toMatch(/deflexión/i);
    // La viga de 5.25 m ya sale de la envolvente de 5 m; el aviso de losa no
    // debe convertirse en un rojo adicional.
    expect(cerca.resultado.requiereIngeniero).toBe(true);
    expect(cerca.resultado.chequeos.some(c => c.id.startsWith('losa-') && c.estado === 'bad')).toBe(false);

    const dentro = correr({ largo: 5, ancho: 5, nPanosX: 1, nPanosY: 1 });
    expect(dentro.resultado.chequeos.find(c => c.id.startsWith('losa-'))?.estado).toBe('ok');
  });

  it('una luz de 6 m sale de la envolvente y deriva a ingeniero', () => {
    const { resultado } = correr({ largo: 6, ancho: 6, nPanosX: 1, nPanosY: 1 });

    expect(resultado.losas[0].espesor).toBe(25);
    expect(resultado.vigas.every(v => v.tipo === 'solera' && v.b === 13 && v.h === 25)).toBe(true);
    expect(resultado.requiereIngeniero).toBe(true);
    expect(
      rojos(resultado).some(c => c.id.startsWith('viga-') && /luz/i.test(c.detalle)),
    ).toBe(true);
  });

  it('suelo blando deriva a estudio de mecánica de suelos', () => {
    const { resultado } = correr({ suelo: 'blando' });

    expect(resultado.requiereIngeniero).toBe(true);
    expect(resultado.motivos.join(' ')).toMatch(/estudio/i);
  });

  it('en pórticos exige ingeniero aunque la sección axial cumpla', () => {
    const { resultado } = correr({ sistema: 'porticos' });

    expect(resultado.requiereIngeniero).toBe(true);
    expect(resultado.columnas.every(c => c.b >= 25 && c.h >= 25)).toBe(true);
    expect(resultado.cimientos.every(c => c.tipo === 'zapata')).toBe(true);
    expect(resultado.motivos.join(' ')).toMatch(/pórticos/i);
    expect(resultado.iteraciones).toBeGreaterThanOrEqual(1);
    expect(resultado.iteraciones).toBeLessThanOrEqual(3);
  });

  it('una planta alargada avisa; una muy alargada deriva a ingeniero', () => {
    const aviso = correr({ largo: 15, ancho: 4, nPanosX: 3, nPanosY: 1, pisos: 1 });
    expect(aviso.resultado.chequeos.find(c => c.id === 'regularidad-planta')?.estado).toBe('warn');
    expect(aviso.resultado.requiereIngeniero).toBe(false);

    const fuera = correr({ largo: 20, ancho: 4, nPanosX: 4, nPanosY: 1, pisos: 1 });
    expect(fuera.resultado.chequeos.find(c => c.id === 'regularidad-planta')?.estado).toBe('bad');
    expect(fuera.resultado.requiereIngeniero).toBe(true);
  });

  it('reparte toda la carga de losa entre las vigas que la soportan', () => {
    const { modelo, resultado } = correr();
    expect(modelo.planta.area).toBe(80);

    for (const nivel of modelo.niveles) {
      let calculada = 0;
      for (const pano of modelo.planta.panos) {
        const losa = resultado.losas.find(l => l.panoId === pano.id)!;
        calculada += pano.anchoX * pano.anchoY * cargaLosa(losa.espesor, nivel.tipo).servicio;
      }

      let asignada = 0;
      for (const viga of resultado.vigas) {
        const carga = viga.cargas.find(c => c.nivelId === nivel.id)!;
        asignada += (carga.losaMuerta + carga.losaViva) * viga.luz;
      }

      expect(Math.abs(asignada - calculada) / calculada).toBeLessThan(1e-9);
      expect(resultado.chequeos.find(c => c.id === `balance-${nivel.id}`)?.estado).toBe('ok');
    }
  });

  it('la escalera cumple Blondel y avisa si no cabe en un tramo', () => {
    const cabe = correr({ escalera: true });
    expect(cabe.resultado.escalera).toBeDefined();
    expect(cabe.resultado.escalera?.huella).toBe(27);
    expect(cabe.resultado.escalera?.contrahuella).toBeCloseTo(17.5, 6);
    expect(cabe.resultado.escalera?.blondel).toBeCloseTo(62, 6);
    expect(cabe.resultado.chequeos.find(c => c.id === 'escalera')?.estado).toBe('ok');
    expect(cabe.resultado.requiereIngeniero).toBe(false);

    const noCabe = correr({ largo: 4, ancho: 4, nPanosX: 1, nPanosY: 1, escalera: true });
    expect(noCabe.resultado.chequeos.find(c => c.id === 'escalera-espacio')?.estado).toBe('warn');

    const alto = correr({ alturaPiso: 3.6, escalera: true });
    expect(alto.resultado.chequeos.find(c => c.id === 'escalera')?.estado).toBe('bad');
    expect(alto.resultado.requiereIngeniero).toBe(true);
  });

  it('informa la versión de reglas usada', () => {
    const { resultado } = correr();
    expect(resultado.reglasVersion).toMatch(/^\d{4}\.\d{2}-/);
  });

  it('las medidas del modelo pasan las calculadoras reales sin avisos rojos', () => {
    const { resultado } = correr();

    const viga = resultado.vigas.find(v => v.dir === 'y')!;
    calculoSinRojos('vigas', {
      b: viga.b,
      h: viga.h,
      luz: viga.luz,
      cant: 1,
      nSup: 2,
      dSup: '1/2',
      nInf: 2,
      dInf: '1/2',
      dEst: '1/4',
      rec: 4,
      fc: 210,
      sis: 'confinada',
      tipoViga: viga.tipo,
      espesorLosa: 17,
    });

    const columna = resultado.columnas[0];
    calculoSinRojos('columnas', {
      b: columna.b,
      h: columna.h,
      alto: 2.8,
      cant: 1,
      nVar: columna.nVar,
      dVar: columna.dVar,
      dEst: columna.dEst,
      rec: 4,
      fc: 210,
      sis: 'confinada',
    });

    const losa = resultado.losas[0];
    calculoSinRojos('losa', {
      largo: losa.luz,
      ancho: losa.ancho,
      espesor: losa.espesor as 17 | 22 | 25 | 30,
      fc: 210,
      nInf: 2,
      dInf: '1/2',
      nBast: 1,
      dBast: '3/8',
    });
  });
});
