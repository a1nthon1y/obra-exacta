import type { EtapaGuardada, ObraDatos, ProyectoEdificio } from './obraStore';
import type { PreciosUsuario } from './totalizar';
import type { ContextoPredimension, PlantaCasa } from '../engine/predimensionar';
import type { DatosCasa } from '../engine/modelo/tipos';
import { validarDatosCasa } from '../engine/modelo/geometria';

export const RESPALDO_APP = 'metra-peru' as const;
export const RESPALDO_SCHEMA = 1;

// Se aceptan respaldos de la versión anterior para no romper una obra ya guardada.
const APPS_ACEPTADAS = new Set<string>([RESPALDO_APP, 'obra-exacta']);

export interface RespaldoObra extends ObraDatos {
  app: typeof RESPALDO_APP;
  schema: number;
  exportado: string;
}

export type ResultadoImportacion =
  | { ok: true; data: ObraDatos; exportado: string }
  | { ok: false; error: string };

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function esTexto(v: unknown): v is string {
  return typeof v === 'string';
}

function esNumero(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function esMaterial(v: unknown): boolean {
  if (!esObjeto(v)) return false;
  if (!esTexto(v.id) || !esNumero(v.cant) || !esNumero(v.comprar)) return false;
  if (v.nota !== undefined && !esTexto(v.nota)) return false;
  if (v.desglose !== undefined && !esTexto(v.desglose)) return false;
  return true;
}

function esResumenItem(v: unknown): boolean {
  if (!esObjeto(v)) return false;
  return esTexto(v.nombre)
    && (esTexto(v.valor) || esNumero(v.valor))
    && esTexto(v.unidad);
}

function esAviso(v: unknown): boolean {
  if (!esObjeto(v)) return false;
  return (v.n === 'ok' || v.n === 'warn' || v.n === 'bad') && esTexto(v.t);
}

function esResultado(v: unknown): boolean {
  if (!esObjeto(v)) return false;
  return esTexto(v.titulo)
    && esTexto(v.detalle)
    && Array.isArray(v.resumen) && v.resumen.every(esResumenItem)
    && Array.isArray(v.mats) && v.mats.every(esMaterial)
    && Array.isArray(v.avisos) && v.avisos.every(esAviso)
    && Array.isArray(v.pasos) && v.pasos.every(esTexto);
}

function esEtapa(v: unknown): v is EtapaGuardada {
  if (!esObjeto(v)) return false;
  if (!esTexto(v.id) || !esTexto(v.titulo) || !esTexto(v.detalle)) return false;
  if (!esNumero(v.timestamp) || !esResultado(v.resultado)) return false;
  if (v.proyectoId !== undefined && !esTexto(v.proyectoId)) return false;
  if (v.proyectoNombre !== undefined && !esTexto(v.proyectoNombre)) return false;
  if (v.piso !== undefined) {
    if (!Number.isInteger(v.piso) || (v.piso as number) < 1 || (v.piso as number) > 5) return false;
  }
  return true;
}

function esProyecto(v: unknown): v is ProyectoEdificio {
  if (!esObjeto(v)) return false;
  return esTexto(v.id)
    && esTexto(v.nombre)
    && Number.isInteger(v.pisos)
    && (v.pisos as number) >= 3
    && (v.pisos as number) <= 5
    && esNumero(v.creado);
}

function esListaComprados(v: unknown): v is Record<string, boolean> {
  if (!esObjeto(v)) return false;
  return Object.values(v).every(valor => typeof valor === 'boolean');
}

function esPlanta(v: unknown): v is PlantaCasa {
  if (!esObjeto(v)) return false;
  return esNumero(v.largo) && (v.largo as number) > 0
    && esNumero(v.ancho) && (v.ancho as number) > 0
    && esNumero(v.nPanosX) && (v.nPanosX as number) >= 1
    && esNumero(v.nPanosY) && (v.nPanosY as number) >= 1;
}

function esContexto(v: unknown): v is ContextoPredimension {
  if (!esObjeto(v)) return false;
  const pisosOk = v.pisos === 1 || v.pisos === 2;
  const sistemaOk = v.sistema === 'confinada' || v.sistema === 'porticos';
  const sueloOk = v.suelo === 'blando' || v.suelo === 'intermedio' || v.suelo === 'duro';
  const numerosOk = esNumero(v.luz) && (v.luz as number) > 0
    && esNumero(v.alturaPiso) && (v.alturaPiso as number) > 0;
  const paOk = v.pa === undefined || (esNumero(v.pa) && (v.pa as number) > 0);
  const plantaOk = v.planta === undefined || esPlanta(v.planta);
  return pisosOk && sistemaOk && sueloOk && numerosOk && paOk && plantaOk;
}

function esDatosCasa(v: unknown): v is DatosCasa {
  if (!esObjeto(v)) return false;
  if (!esTexto(v.nombre)) return false;
  if (v.pisos !== 1 && v.pisos !== 2) return false;
  if (v.sistema !== 'confinada' && v.sistema !== 'porticos') return false;
  if (!esNumero(v.largo) || (v.largo as number) <= 0) return false;
  if (!esNumero(v.ancho) || (v.ancho as number) <= 0) return false;
  if (!Number.isInteger(v.nPanosX) || (v.nPanosX as number) < 1) return false;
  if (!Number.isInteger(v.nPanosY) || (v.nPanosY as number) < 1) return false;
  if (!esNumero(v.alturaPiso) || (v.alturaPiso as number) <= 0) return false;
  if (v.suelo !== 'blando' && v.suelo !== 'intermedio' && v.suelo !== 'duro' && v.suelo !== 'manual') {
    return false;
  }
  if (v.pa !== undefined && (!esNumero(v.pa) || (v.pa as number) <= 0)) return false;
  if (![1, 2, 3, 4].includes(v.zonaSismica as number)) return false;
  if (typeof v.escalera !== 'boolean') return false;
  if (![175, 210, 245, 280].includes(v.fc as number)) return false;
  if (!esNumero(v.fy)) return false;

  for (const clave of ['ejesX', 'ejesY'] as const) {
    const ejes = v[clave];
    if (ejes === undefined) continue;
    if (!Array.isArray(ejes) || !ejes.every(esNumero)) return false;
  }

  if (v.azoteaTransitable !== undefined && typeof v.azoteaTransitable !== 'boolean') return false;
  if (v.muros !== undefined) {
    if (!esObjeto(v.muros)) return false;
    if (
      v.muros.omitidos !== undefined
      && (!Array.isArray(v.muros.omitidos) || !v.muros.omitidos.every(esTexto))
    ) {
      return false;
    }
    if (v.muros.vanos !== undefined) {
      if (!esObjeto(v.muros.vanos)) return false;
      if (!Object.values(v.muros.vanos).every(valor => esNumero(valor) && valor >= 0)) {
        return false;
      }
    }
  }

  // El validador del motor es la última barrera: evita que un respaldo
  // manipulado genere un modelo con paños fuera de la envolvente.
  return validarDatosCasa(v as unknown as DatosCasa).length === 0;
}

export function crearRespaldo(datos: ObraDatos): RespaldoObra {
  return {
    app: RESPALDO_APP,
    schema: RESPALDO_SCHEMA,
    exportado: new Date().toISOString(),
    etapas: datos.etapas,
    precios: datos.precios,
    proyectos: datos.proyectos,
    proyectoActivoId: datos.proyectoActivoId,
    pisoActivo: datos.pisoActivo,
    comprados: datos.comprados,
    contexto: datos.contexto,
    casa: datos.casa,
  };
}

export function serializarRespaldo(datos: ObraDatos): string {
  return JSON.stringify(crearRespaldo(datos), null, 2);
}

export function nombreArchivoRespaldo(fecha = new Date()): string {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `metra-peru-${y}-${m}-${d}.json`;
}

/**
 * Valida un archivo de respaldo antes de reemplazar la obra actual. Acepta una
 * obra vacía (0 partidas), que es justamente el caso de restaurar en un equipo
 * nuevo. No confía en el archivo: comprueba app, versión y la forma de los
 * datos que luego se renderizan.
 */
export function parsearRespaldo(texto: string): ResultadoImportacion {
  let raw: unknown;
  try {
    // Algunos editores guardan el JSON con BOM; JSON.parse no lo acepta.
    raw = JSON.parse(texto.replace(/^\uFEFF/, ''));
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido.' };
  }

  if (!esObjeto(raw)) return { ok: false, error: 'El respaldo no tiene el formato esperado.' };
  if (!esTexto(raw.app) || !APPS_ACEPTADAS.has(raw.app)) {
    return { ok: false, error: 'No parece un respaldo de Metra Perú (falta la marca de la app).' };
  }
  if (raw.schema !== RESPALDO_SCHEMA) {
    return { ok: false, error: `Versión de respaldo no compatible (se esperaba la ${RESPALDO_SCHEMA}).` };
  }

  if (!Array.isArray(raw.etapas) || !raw.etapas.every(esEtapa)) {
    return { ok: false, error: 'El respaldo tiene partidas incompletas o dañadas.' };
  }
  if (!esObjeto(raw.precios)) {
    return { ok: false, error: 'El respaldo no contiene una lista de precios válida.' };
  }
  if (!Array.isArray(raw.proyectos) || !raw.proyectos.every(esProyecto)) {
    return { ok: false, error: 'El respaldo tiene proyectos incompletos o dañados.' };
  }
  // Los respaldos anteriores al checklist no traen `comprados`.
  let comprados: Record<string, boolean> = {};
  if (raw.comprados !== undefined) {
    if (!esListaComprados(raw.comprados)) {
      return { ok: false, error: 'El respaldo tiene una lista de compras dañada.' };
    }
    comprados = raw.comprados;
  }

  // Los respaldos anteriores al predimensionado no traen `contexto`.
  let contexto: ContextoPredimension | undefined;
  if (raw.contexto !== undefined) {
    if (!esContexto(raw.contexto)) {
      return { ok: false, error: 'El respaldo tiene datos de predimensionado dañados.' };
    }
    contexto = raw.contexto;
  }

  // Los respaldos anteriores a F2 no traen el modelo de casa completo.
  let casa: DatosCasa | undefined;
  if (raw.casa !== undefined) {
    if (!esDatosCasa(raw.casa)) {
      return { ok: false, error: 'El respaldo tiene un modelo de casa dañado.' };
    }
    casa = raw.casa;
  }

  const precios: PreciosUsuario = {};
  for (const [id, precio] of Object.entries(raw.precios)) {
    if (!esNumero(precio) || precio < 0) {
      return { ok: false, error: `El precio de "${id}" no es un número válido.` };
    }
    precios[id] = precio;
  }

  const proyectos = raw.proyectos as ProyectoEdificio[];
  const proyectoActivoId = esTexto(raw.proyectoActivoId)
    && proyectos.some(p => p.id === raw.proyectoActivoId)
    ? raw.proyectoActivoId
    : null;
  const maxPiso = proyectos.find(p => p.id === proyectoActivoId)?.pisos ?? 5;
  const pisoActivo = proyectoActivoId && esNumero(raw.pisoActivo) && Number.isInteger(raw.pisoActivo)
    ? Math.max(1, Math.min(maxPiso, raw.pisoActivo))
    : 1;

  return {
    ok: true,
    exportado: esTexto(raw.exportado) ? raw.exportado : '',
    data: {
      etapas: raw.etapas as EtapaGuardada[],
      precios,
      proyectos,
      proyectoActivoId,
      pisoActivo,
      comprados,
      contexto,
      casa,
    },
  };
}
