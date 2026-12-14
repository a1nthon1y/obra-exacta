import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ResultadoCalculo } from '../engine/types';
import type { ContextoPredimension } from '../engine/predimensionar';
import { CONTEXTO_PREDIMENSION_INICIAL } from '../engine/predimensionar';
import type { DatosCasa } from '../engine/modelo';
import { DATOS_CASA_INICIAL } from '../config/casa';
import type { PreciosUsuario } from './totalizar';
import {
  copiarEtapaAPisos as copiarEtapaDatos,
  moverEtapa as moverEtapaDatos,
} from './organizar';
import type { DestinoPartida } from './organizar';

export type { CatItem, Catalogo } from '../engine/types';
export { CATALOGO } from './catalogo';
export type { EtapaParaTotalizar, PreciosUsuario } from './totalizar';

export interface EtapaGuardada {
  id: string;         // 'cimientos' | 'muros' | ...
  titulo: string;
  detalle: string;
  resultado: ResultadoCalculo;
  timestamp: number;
  proyectoId?: string;     // proyecto de edificio al que pertenece la partida
  proyectoNombre?: string; // nombre al momento de guardar (para desgloses y PDF)
  piso?: number;           // 1..5; undefined = obra general / casa
}

export interface ProyectoEdificio {
  id: string;
  nombre: string;
  pisos: number;   // 3..5 (límite de producto)
  creado: number;
}

/** Datos que viajan en un respaldo JSON. No incluye las acciones del store. */
export interface ObraDatos {
  etapas: EtapaGuardada[];
  precios: PreciosUsuario;
  proyectos: ProyectoEdificio[];
  proyectoActivoId: string | null;
  pisoActivo: number;
  /** Materiales ya comprados, por id de catálogo. */
  comprados: Record<string, boolean>;
  /** Contexto de predimensionado (opcional en respaldos antiguos). */
  contexto?: ContextoPredimension;
  /** Modelo de casa completo; opcional en respaldos anteriores a F2. */
  casa?: DatosCasa;
}

interface ObraState {
  etapas: EtapaGuardada[];
  precios: PreciosUsuario;
  proyectos: ProyectoEdificio[];
  proyectoActivoId: string | null;
  pisoActivo: number;
  comprados: Record<string, boolean>;
  /** Datos compartidos por todas las calculadoras para predimensionar. */
  contexto: ContextoPredimension;
  /** Datos de la casa completa que alimentan el modelo estructural. */
  casa: DatosCasa;
  agregarEtapa: (e: EtapaGuardada) => void;
  reemplazarPartidasModelo: (etapas: EtapaGuardada[]) => void;
  quitarEtapa: (idx: number) => void;
  crearProyecto: (nombre: string, pisos: number) => string;
  setProyectoActivo: (id: string | null) => void;
  setPisoActivo: (piso: number) => void;
  eliminarProyecto: (id: string) => void;
  setContexto: (c: Partial<ContextoPredimension>) => void;
  limpiarContexto: () => void;
  setCasa: (c: Partial<DatosCasa>) => void;
  limpiarCasa: () => void;
  setPrecio: (id: string, precio: number) => void;
  quitarPrecio: (id: string) => void;
  limpiarPrecios: () => void;
  limpiarObra: () => void;
  cargarRespaldo: (datos: ObraDatos) => void;
  moverEtapa: (idx: number, destino: DestinoPartida) => void;
  copiarEtapaAPisos: (idx: number, proyectoId: string, pisos?: number[]) => void;
  toggleComprado: (id: string) => void;
}

const STORAGE_KEY = 'metra-peru-v1';
const LEGACY_STORAGE_KEY = 'obra-exacta-v1';

// Migración silenciosa para no perder la obra de quien probó la versión anterior.
if (typeof window !== 'undefined') {
  try {
    const actual = window.localStorage.getItem(STORAGE_KEY);
    const anterior = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!actual && anterior) {
      window.localStorage.setItem(STORAGE_KEY, anterior);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {
    // Navegación privada o almacenamiento bloqueado: la app sigue funcionando en memoria.
  }
}

export const useObraStore = create<ObraState>()(
  persist(
    (set) => ({
      etapas: [],
      precios: {},
      proyectos: [],
      proyectoActivoId: null,
      pisoActivo: 1,
      comprados: {},
      contexto: CONTEXTO_PREDIMENSION_INICIAL,
      casa: DATOS_CASA_INICIAL,
      agregarEtapa: (e) => set((s) => {
    // Permitir guardar la misma calculadora varias veces con medidas distintas (pisos diferentes)
    // Solo evitamos el caso extremo de doble clic que genere exactamente la misma entrada
    if (s.etapas.length > 0) {
      const ultimo = s.etapas[s.etapas.length - 1];
      if (
        ultimo.id === e.id &&
        ultimo.titulo === e.titulo &&
        ultimo.detalle === e.detalle &&
        ultimo.timestamp === e.timestamp &&
        ultimo.proyectoId === e.proyectoId &&
        ultimo.piso === e.piso
      ) {
        return s;
      }
    }
    return { etapas: [...s.etapas, e] };
  }),
      reemplazarPartidasModelo: (etapas) => set((s) => ({
        // El metrado del modelo se actualiza en bloque: las partidas viejas
        // del modelo se retiran y se reemplazan por las nuevas, sin tocar las
        // partidas que el usuario calculó a mano.
        etapas: [...s.etapas.filter(e => !e.id.startsWith('modelo-')), ...etapas],
      })),
      quitarEtapa: (idx) => set((s) => ({ etapas: s.etapas.filter((_, i) => i !== idx) })),
      crearProyecto: (nombre, pisos) => {
        const n = Number.isFinite(pisos) ? Math.round(pisos) : 3;
        const proyecto: ProyectoEdificio = {
          id: `proy-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          nombre: nombre.trim() || `Edificio de ${Math.min(5, Math.max(3, n))} pisos`,
          pisos: Math.min(5, Math.max(3, n)),
          creado: Date.now(),
        };
        set((s) => ({
          proyectos: [...s.proyectos, proyecto],
          proyectoActivoId: proyecto.id,
          pisoActivo: 1,
        }));
        return proyecto.id;
      },
      setProyectoActivo: (id) => set((s) => {
        if (!id) return { proyectoActivoId: null, pisoActivo: 1 };
        const proyecto = s.proyectos.find(p => p.id === id);
        if (!proyecto) return { proyectoActivoId: null, pisoActivo: 1 };
        return {
          proyectoActivoId: proyecto.id,
          pisoActivo: Math.max(1, Math.min(proyecto.pisos, s.pisoActivo)),
        };
      }),
      setPisoActivo: (piso) => set((s) => {
        const proyecto = s.proyectos.find(p => p.id === s.proyectoActivoId);
        const max = proyecto?.pisos ?? 5;
        const n = Number.isFinite(piso) ? Math.round(piso) : 1;
        return { pisoActivo: Math.max(1, Math.min(max, n)) };
      }),
      eliminarProyecto: (id) => set((s) => {
        // Solo se elimina si está vacío; las partidas guardadas son del usuario.
        if (s.etapas.some(e => e.proyectoId === id)) return s;
        const eraActivo = s.proyectoActivoId === id;
        return {
          proyectos: s.proyectos.filter(p => p.id !== id),
          proyectoActivoId: eraActivo ? null : s.proyectoActivoId,
          pisoActivo: eraActivo ? 1 : s.pisoActivo,
        };
      }),
      setContexto: (c) => set((s) => {
        const nuevo: ContextoPredimension = { ...s.contexto };
        if (c.pisos !== undefined) nuevo.pisos = c.pisos;
        if (c.sistema !== undefined) nuevo.sistema = c.sistema;
        if (c.luz !== undefined) nuevo.luz = c.luz;
        if (c.alturaPiso !== undefined) nuevo.alturaPiso = c.alturaPiso;
        if (c.suelo !== undefined) nuevo.suelo = c.suelo;
        if (c.pa !== undefined) nuevo.pa = c.pa;
        if (c.planta !== undefined) nuevo.planta = c.planta;
        return { contexto: nuevo };
      }),
      limpiarContexto: () => set({ contexto: CONTEXTO_PREDIMENSION_INICIAL }),
      setCasa: (c) => set((s) => {
        const nuevo: DatosCasa = { ...s.casa, ...c };
        const igual = (Object.keys(nuevo) as Array<keyof DatosCasa>)
          .every(clave => nuevo[clave] === s.casa[clave]);
        return igual ? s : { casa: nuevo };
      }),
      limpiarCasa: () => set({ casa: DATOS_CASA_INICIAL }),
      setPrecio: (id, precio) => set((s) => ({ precios: { ...s.precios, [id]: precio } })),      quitarPrecio: (id) => set((s) => {
        const nuevo = { ...s.precios };
        delete nuevo[id];
        return { precios: nuevo };
      }),
      limpiarPrecios: () => set({ precios: {} }),
      limpiarObra: () => set({ etapas: [], comprados: {} }),
      cargarRespaldo: (datos) => set({
        etapas: datos.etapas,
        precios: datos.precios,
        proyectos: datos.proyectos,
        proyectoActivoId: datos.proyectoActivoId,
        pisoActivo: datos.pisoActivo,
        comprados: datos.comprados ?? {},
        contexto: datos.contexto ?? CONTEXTO_PREDIMENSION_INICIAL,
        casa: datos.casa ?? DATOS_CASA_INICIAL,
      }),
      moverEtapa: (idx, destino) => set((s) => {
        const etapas = moverEtapaDatos(s.etapas, idx, destino, s.proyectos);
        return etapas === s.etapas ? s : { etapas };
      }),
      copiarEtapaAPisos: (idx, proyectoId, pisos) => set((s) => {
        const proyecto = s.proyectos.find(p => p.id === proyectoId);
        if (!proyecto) return s;
        const etapas = copiarEtapaDatos(s.etapas, idx, proyecto, pisos);
        return etapas === s.etapas ? s : { etapas };
      }),
      toggleComprado: (id) => set((s) => {
        const comprados = { ...s.comprados };
        if (comprados[id]) delete comprados[id];
        else comprados[id] = true;
        return { comprados };
      }),
    }),
    { name: STORAGE_KEY }
  )
);

// ─── Consolidado de Mi obra ───────────────────────────────────────────────────
// La lógica vive en ./totalizar para poder probarla sin montar zustand.
export { totalizarObra } from './totalizar';
