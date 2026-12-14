import { describe, expect, it } from 'vitest';
import { crearModelo, validarDatosCasa } from './geometria';
import type { DatosCasa } from './tipos';

const BASE: DatosCasa = {
  nombre: 'Casa base',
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

describe('geometría del modelo estructural', () => {
  it('reparte ejes iguales y arma cuatro paños en 8×10', () => {
    const modelo = crearModelo(BASE);

    expect(modelo.planta.ejesX.map(e => e.pos)).toEqual([0, 4, 8]);
    expect(modelo.planta.ejesY.map(e => e.pos)).toEqual([0, 5, 10]);
    expect(modelo.planta.panos).toHaveLength(4);
    expect(modelo.planta.area).toBe(80);

    const pano = modelo.planta.panos[0];
    expect(pano.anchoX).toBe(4);
    expect(pano.anchoY).toBe(5);
    expect(pano.luzCorta).toBe(4);
    expect(pano.direccionViguetas).toBe('x');
  });

  it('calcula áreas tributarias de esquina, borde y centro', () => {
    const modelo = crearModelo(BASE);
    const porId = new Map(modelo.elementos.columnas.map(c => [c.id, c]));

    expect(porId.get('C-1-1')?.posicion).toBe('esquina');
    expect(porId.get('C-1-1')?.areaTributaria).toBe(5); // 2 × 2.5

    expect(porId.get('C-2-1')?.posicion).toBe('borde');
    expect(porId.get('C-2-1')?.areaTributaria).toBe(10); // 4 × 2.5

    expect(porId.get('C-2-2')?.posicion).toBe('centro');
    expect(porId.get('C-2-2')?.areaTributaria).toBe(20); // 4 × 5
  });

  it('solo las vigas perpendiculares a las viguetas reciben losa', () => {
    const modelo = crearModelo(BASE);
    const porId = new Map(modelo.elementos.vigas.map(v => [v.id, v]));

    // Viguetas en X: las vigas que corren en Y son las que apoyan la losa.
    const vigaY = porId.get('VY-2-1'); // línea X2 (x=4), tramo Y1
    expect(vigaY?.luz).toBe(5);
    expect(vigaY?.bTributaria).toBe(4); // 2 m del paño izquierdo + 2 m del derecho

    const vigaX = porId.get('VX-1-1'); // línea Y1 (y=0), tramo X1
    expect(vigaX?.luz).toBe(4);
    expect(vigaX?.bTributaria).toBe(0); // paralela a las viguetas
  });

  it('crea muros en todos los ejes para confinada y solo fachada para pórticos', () => {
    const confinada = crearModelo(BASE);
    expect(confinada.elementos.muros).toHaveLength(12);
    expect(confinada.elementos.cimientos).toHaveLength(12);
    expect(confinada.elementos.cimientos.every(c => c.tipo === 'corrido')).toBe(true);

    const porticos = crearModelo({ ...BASE, sistema: 'porticos' });
    expect(porticos.elementos.muros).toHaveLength(8); // perímetro
    expect(porticos.elementos.cimientos).toHaveLength(9); // una zapata por columna
    expect(porticos.elementos.cimientos.every(c => c.tipo === 'zapata')).toBe(true);
  });

  it('respeta ejes personalizados y detecta paños desiguales', () => {
    const modelo = crearModelo({
      ...BASE,
      largo: 10,
      nPanosX: 3,
      ejesX: [0, 2, 8, 10],
    });

    expect(modelo.planta.panos.filter(p => p.iy === 0).map(p => p.anchoX)).toEqual([2, 6, 2]);
    expect(modelo.planta.panos).toHaveLength(6);
  });

  it('arma los niveles y la azotea según el número de pisos', () => {
    const dosPisos = crearModelo(BASE);
    expect(dosPisos.niveles).toHaveLength(2);
    expect(dosPisos.niveles[0]).toMatchObject({ id: 'N1', cota: 2.8, tipo: 'piso' });
    expect(dosPisos.niveles[1]).toMatchObject({ id: 'N2', cota: 5.6, tipo: 'azotea' });

    const unPiso = crearModelo({ ...BASE, pisos: 1 });
    expect(unPiso.niveles).toHaveLength(1);
    expect(unPiso.niveles[0]).toMatchObject({ id: 'N1', cota: 2.8, tipo: 'azotea' });
  });

  it('incluye la escalera cuando se pide', () => {
    const modelo = crearModelo({ ...BASE, escalera: true });
    expect(modelo.elementos.escalera).toBeDefined();
    expect(modelo.elementos.escalera?.panoId).toBe('P-1-1');
    expect(modelo.elementos.escalera?.ancho).toBeGreaterThanOrEqual(0.9);
    expect(modelo.elementos.escalera?.ancho).toBeLessThanOrEqual(1.2);
  });

  it('rechaza datos fuera de la envolvente', () => {
    expect(validarDatosCasa({ ...BASE, largo: 0 })).toContain('El largo debe ser mayor a cero.');
    expect(validarDatosCasa({ ...BASE, nPanosX: 0 }).length).toBeGreaterThan(0);
    expect(validarDatosCasa({ ...BASE, suelo: 'manual', pa: 0 }).length).toBeGreaterThan(0);
    expect(() => crearModelo({ ...BASE, alturaPiso: 5 })).toThrow(/altura/i);
  });
});
