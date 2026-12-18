import { describe, expect, it } from 'vitest';
import type { ProyectoEdificio } from './obraStore';
import { esModoEdificio, proyectoActivoDe } from './modoEdificio';

const edificio: ProyectoEdificio = {
  id: 'proy-1',
  nombre: 'Edificio de prueba',
  pisos: 4,
  creado: 1,
};

describe('selector central de modo edificio', () => {
  it('sin proyecto activo permanece en modo casa 1–2 pisos', () => {
    expect(proyectoActivoDe({ proyectos: [], proyectoActivoId: null })).toBeNull();
    expect(esModoEdificio({ proyectos: [], proyectoActivoId: null })).toBe(false);
  });

  it('con proyecto activo devuelve el proyecto y activa el modo edificio', () => {
    expect(proyectoActivoDe({ proyectos: [edificio], proyectoActivoId: 'proy-1' })).toEqual(edificio);
    expect(esModoEdificio({ proyectos: [edificio], proyectoActivoId: 'proy-1' })).toBe(true);
  });

  it('un id huérfano no activa el modo edificio', () => {
    expect(proyectoActivoDe({ proyectos: [edificio], proyectoActivoId: 'proy-inexistente' })).toBeNull();
    expect(esModoEdificio({ proyectos: [edificio], proyectoActivoId: 'proy-inexistente' })).toBe(false);
  });
});
