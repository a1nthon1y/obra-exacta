import { useObraStore } from './obraStore';
import type { ProyectoEdificio } from './obraStore';

export interface EstadoProyectoActivo {
  proyectos: ProyectoEdificio[];
  proyectoActivoId: string | null;
}

/** Proyecto de edificio activo; null significa modo casa de 1–2 pisos. */
export function proyectoActivoDe({
  proyectos,
  proyectoActivoId,
}: EstadoProyectoActivo): ProyectoEdificio | null {
  if (!proyectoActivoId) return null;
  return proyectos.find(p => p.id === proyectoActivoId) ?? null;
}

/**
 * Frontera de producto: con un proyecto de edificio activo no se predimensiona
 * ni se sugiere una medida; solo se metra con planos por piso.
 */
export function esModoEdificio(estado: EstadoProyectoActivo): boolean {
  return proyectoActivoDe(estado) !== null;
}

/**
 * Hook central para calculadoras y avisos de alcance. La fuente de verdad es
 * `proyectoActivo !== null`, igual que en `ProyectoActivoBar` y `Edificio`.
 */
export function useModoEdificio(): {
  esEdificio: boolean;
  proyectoActivo: ProyectoEdificio | null;
} {
  const proyectoActivo = useObraStore(s => proyectoActivoDe(s));
  return { esEdificio: proyectoActivo !== null, proyectoActivo };
}
