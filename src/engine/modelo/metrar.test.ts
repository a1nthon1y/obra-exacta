import { describe, expect, it } from 'vitest';
import { DATOS_CASA_INICIAL } from '../../config/casa';
import { CATALOGO } from '../../store/catalogo';
import { crearModelo } from './geometria';
import { metrarModelo } from './metrar';
import { predimensionarModelo } from './predimensionar';
import type { DatosCasa } from './tipos';

function metrar(datos: DatosCasa = DATOS_CASA_INICIAL) {
  const modelo = crearModelo(datos);
  return metrarModelo(modelo, predimensionarModelo(modelo));
}

function cantidadCemento(metrado: ReturnType<typeof metrar>): number {
  return metrado.partidas.reduce(
    (total, partida) => total + partida.resultado.mats
      .filter(mat => mat.id === 'cemento')
      .reduce((suma, mat) => suma + mat.cant, 0),
    0,
  );
}

describe('metrado del modelo', () => {
  it('genera partidas por familia con materiales válidos del catálogo', () => {
    const metrado = metrar();

    expect(metrado.errores).toEqual([]);
    expect(metrado.partidas.map(p => p.id)).toEqual(
      expect.arrayContaining(['losas', 'vigas', 'columnas', 'muros', 'cimentacion', 'escalera']),
    );

    for (const partida of metrado.partidas) {
      expect(partida.resultado.mats.length).toBeGreaterThan(0);
      for (const mat of partida.resultado.mats) {
        expect(CATALOGO[mat.id], `Material ${mat.id} en ${partida.id}`).toBeDefined();
        expect(Number.isFinite(mat.cant)).toBe(true);
        expect(mat.cant).toBeGreaterThan(0);
        expect(Number.isFinite(mat.comprar)).toBe(true);
      }
    }
  });

  it('multiplica las partidas repetidas al pasar de uno a dos pisos', () => {
    const unPiso = metrar({ ...DATOS_CASA_INICIAL, pisos: 1 });
    const dosPisos = metrar({ ...DATOS_CASA_INICIAL, pisos: 2 });

    expect(cantidadCemento(dosPisos)).toBeGreaterThan(cantidadCemento(unPiso));
    expect(dosPisos.partidas.find(p => p.id === 'losas')?.detalle).toContain('2 nivel');
    expect(dosPisos.partidas.find(p => p.id === 'muros')?.detalle).toContain('2 nivel');
  });

  it('usa cimiento corrido en confinada y zapatas en pórticos', () => {
    const confinada = metrar();
    const porticos = metrar({ ...DATOS_CASA_INICIAL, sistema: 'porticos' });

    expect(confinada.partidas.find(p => p.id === 'cimentacion')?.detalle).toContain('cimiento corrido');
    expect(porticos.partidas.find(p => p.id === 'cimentacion')?.detalle).toContain('zapata');
    expect(porticos.partidas.find(p => p.id === 'muros')?.detalle).toContain('13 cm');
  });

  it('omite la escalera cuando el modelo no la incluye', () => {
    const metrado = metrar({ ...DATOS_CASA_INICIAL, escalera: false });

    expect(metrado.partidas.some(p => p.id === 'escalera')).toBe(false);
    expect(metrado.errores).toEqual([]);
  });

  it('marca el metrado cuando el modelo requiere ingeniero', () => {
    const metrado = metrar({
      ...DATOS_CASA_INICIAL,
      largo: 12,
      ancho: 12,
      nPanosX: 1,
      nPanosY: 1,
      sistema: 'porticos',
      pisos: 2,
      escalera: false,
    });

    expect(metrado.requiereIngeniero).toBe(true);
    expect(metrado.avisos[0]).toContain('chequeos rojos');
    expect(metrado.partidas.length).toBeGreaterThan(0);
  });
});
