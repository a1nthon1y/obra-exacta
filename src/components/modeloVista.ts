import type { Chequeo, DatosCasa, EstadoChequeo, ResultadoModelo } from '../engine/modelo';
import { catalogoMuros, validarDatosCasa } from '../engine/modelo/geometria';
import type { MuroCandidato } from '../engine/modelo/geometria';
import { ENVOLVENTE } from '../engine/reglas/reglas';
import { SUELO_ETIQUETA } from '../config/casa';

/**
 * El tablero guarda textos para que el usuario pueda borrar un campo sin que
 * el input se convierta en un cero. `desdeBorrador` valida y devuelve el
 * `DatosCasa` solo cuando todo está completo; si no, la página conserva el
 * último modelo válido y muestra los errores.
 */
export interface BorradorCasa {
  nombre: string;
  pisos: '1' | '2';
  sistema: DatosCasa['sistema'];
  largo: string;
  ancho: string;
  nPanosX: string;
  nPanosY: string;
  alturaPiso: string;
  suelo: DatosCasa['suelo'];
  pa: string;
  zonaSismica: '1' | '2' | '3' | '4';
  escalera: boolean;
  fc: '175' | '210' | '245' | '280';
  /** Tramos de muro apagados (IDs de viga). */
  murosOmitidos: string[];
  /** Ancho total de vanos en metros, como texto editable por ID de viga. */
  murosVanos: Record<string, string>;
  azoteaTransitable: boolean;
}

export interface ResultadoBorrador {
  datos?: DatosCasa;
  errores: string[];
}

export function aBorrador(d: DatosCasa): BorradorCasa {
  return {
    nombre: d.nombre,
    pisos: String(d.pisos) as BorradorCasa['pisos'],
    sistema: d.sistema,
    largo: String(d.largo),
    ancho: String(d.ancho),
    nPanosX: String(d.nPanosX),
    nPanosY: String(d.nPanosY),
    alturaPiso: String(d.alturaPiso),
    suelo: d.suelo,
    pa: d.pa !== undefined ? String(d.pa) : '',
    zonaSismica: String(d.zonaSismica) as BorradorCasa['zonaSismica'],
    escalera: d.escalera,
    fc: String(d.fc) as BorradorCasa['fc'],
    murosOmitidos: [...(d.muros?.omitidos ?? [])],
    murosVanos: Object.fromEntries(
      Object.entries(d.muros?.vanos ?? {}).map(([id, valor]) => [id, String(valor)]),
    ),
    azoteaTransitable: d.azoteaTransitable === true,
  };
}

/** Construye la base de `DatosCasa` (sin muros ni azotea) desde el borrador. */
export function datosBaseDesdeBorrador(b: BorradorCasa): DatosCasa {
  return {
    nombre: b.nombre.trim() || 'Mi casa',
    pisos: b.pisos === '1' ? 1 : 2,
    sistema: b.sistema,
    largo: Number(b.largo),
    ancho: Number(b.ancho),
    nPanosX: Number(b.nPanosX),
    nPanosY: Number(b.nPanosY),
    alturaPiso: Number(b.alturaPiso),
    suelo: b.suelo,
    pa: b.suelo === 'manual' && b.pa.trim() !== '' ? Number(b.pa) : undefined,
    zonaSismica: Number(b.zonaSismica) as DatosCasa['zonaSismica'],
    escalera: b.escalera,
    fc: Number(b.fc) as DatosCasa['fc'],
    fy: 4200,
    // El tablero reparte paños iguales: si un respaldo traía ejes
    // personalizados, se descartan para que no queden inconsistentes.
    ejesX: undefined,
    ejesY: undefined,
  };
}

export interface ResultadoBaseBorrador {
  datos?: DatosCasa;
  errores: string[];
}

/**
 * Valida solo la geometría y los datos generales del borrador, sin evaluar
 * muros/vanos. Sirve para que el wizard pueda avanzar de paso y corregir un
 * vano inválido sin quedar atrapado en una pantalla anterior.
 */
export function validarBaseBorrador(b: BorradorCasa): ResultadoBaseBorrador {
  const datos = datosBaseDesdeBorrador(b);
  const errores = validarDatosCasa(datos);
  return errores.length > 0 ? { errores } : { datos, errores: [] };
}

/**
 * Catálogo de muros para la interfaz. Se calcula con la geometría base aunque
 * los vanos todavía sean inválidos, para que el editor no desaparezca mientras
 * el usuario corrige un error.
 */
export function catalogoMurosDesdeBorrador(b: BorradorCasa): MuroCandidato[] {
  const base = datosBaseDesdeBorrador(b);
  // Solo importan sistema, largo, ancho y paños para el catálogo. Los campos
  // de suelo, material o altura se neutralizan para que el editor de muros no
  // desaparezca mientras el usuario corrige un dato de otro paso.
  const alturaValida = Number.isFinite(base.alturaPiso)
    && base.alturaPiso >= ENVOLVENTE.alturaPisoMinima
    && base.alturaPiso <= ENVOLVENTE.alturaPisoMaxima;
  const datosCatalogo: DatosCasa = {
    ...base,
    pisos: base.pisos === 1 ? 1 : 2,
    alturaPiso: alturaValida ? base.alturaPiso : 2.8,
    suelo: 'intermedio',
    pa: undefined,
    zonaSismica: 2,
    fc: 210,
    escalera: false,
    ejesX: undefined,
    ejesY: undefined,
  };
  try {
    return catalogoMuros(datosCatalogo);
  } catch {
    return [];
  }
}

export function desdeBorrador(b: BorradorCasa): ResultadoBorrador {
  const base = validarBaseBorrador(b);
  if (!base.datos) return { errores: base.errores };
  const datosBase = base.datos;

  // Limpia selecciones de muros que quedaron obsoletas al cambiar el sistema
  // o la división de paños. Así el usuario no ve errores por IDs viejos.
  let idsValidos = new Set<string>();
  try {
    idsValidos = new Set(catalogoMuros(datosBase).map(c => c.vigaId));
  } catch {
    idsValidos = new Set();
  }
  const omitidos = [...new Set(
    (b.murosOmitidos ?? []).filter(id => idsValidos.has(id)),
  )];
  const omitidosSet = new Set(omitidos);
  const vanos: Record<string, number> = {};
  const erroresVanos: string[] = [];
  for (const [id, texto] of Object.entries(b.murosVanos ?? {})) {
    if (!idsValidos.has(id)) continue;
    // Un tramo sin muro no tiene vano: se ignora aunque el borrador conserve
    // el texto para el caso de que el usuario vuelva a activarlo.
    if (omitidosSet.has(id)) continue;
    const limpio = String(texto).trim();
    if (limpio === '') continue;
    const valor = Number(limpio);
    if (!Number.isFinite(valor) || valor < 0) {
      erroresVanos.push(`El vano de "${id}" debe ser un número mayor o igual a cero.`);
      continue;
    }
    if (valor > 0) vanos[id] = valor;
  }
  if (erroresVanos.length > 0) return { errores: erroresVanos };

  const hayMuros = omitidos.length > 0 || Object.keys(vanos).length > 0;
  const datos: DatosCasa = {
    ...datosBase,
    ...(hayMuros
      ? {
          muros: {
            ...(omitidos.length > 0 ? { omitidos } : {}),
            ...(Object.keys(vanos).length > 0 ? { vanos } : {}),
          },
        }
      : {}),
    ...(b.azoteaTransitable === true ? { azoteaTransitable: true } : {}),
  };

  const errores = validarDatosCasa(datos);
  return errores.length > 0 ? { errores } : { datos, errores: [] };
}

// ─── Resumen legible del modelo ──────────────────────────────────────────────

export interface FilaResumen {
  id: string;
  label: string;
  valor: string;
  cantidad: string;
}

function unicos(valores: string[]): string {
  return [...new Set(valores)].join(' · ') || '—';
}

function plural(cantidad: number, singular: string, plural_: string): string {
  return `${cantidad} ${cantidad === 1 ? singular : plural_}`;
}

export function filasResumen(r: ResultadoModelo, datos?: DatosCasa): FilaResumen[] {
  const filas: FilaResumen[] = [
    {
      id: 'losas',
      label: 'Losa aligerada',
      valor: unicos(r.losas.map(l => `${l.espesor} cm · viguetas ${l.direccionViguetas.toUpperCase()}`)),
      cantidad: plural(r.losas.length, 'paño', 'paños'),
    },
    {
      id: 'vigas',
      label: 'Vigas y soleras',
      valor: unicos(r.vigas.map(v => `${v.b}×${v.h} cm`)),
      cantidad: (() => {
        const soleras = r.vigas.filter(v => v.tipo === 'solera').length;
        const base = plural(r.vigas.length, 'viga', 'vigas');
        return soleras > 0 ? `${base} · ${plural(soleras, 'solera', 'soleras')}` : base;
      })(),
    },
    {
      id: 'columnas',
      label: 'Columnas',
      valor: unicos(r.columnas.map(c => `${c.b}×${c.h} cm`)),
      cantidad: plural(r.columnas.length, 'columna', 'columnas'),
    },
    {
      id: 'muros',
      label: 'Muros / tabiques',
      valor: unicos(r.muros.map(m => `${(m.espesor * 100).toFixed(0)} cm`)),
      cantidad: (() => {
        const neto = r.muros.reduce((s, m) => s + m.longitudNeta, 0);
        const vanos = r.muros.reduce((s, m) => s + m.vano, 0);
        return `${plural(r.muros.length, 'muro', 'muros')} · ${neto.toFixed(1)} m netos${vanos > 0 ? ` · vanos ${vanos.toFixed(1)} m` : ''}`;
      })(),
    },
    {
      id: 'cimientos',
      label: 'Cimentación',
      valor: unicos(r.cimientos.map(c => `${c.tipo === 'corrido' ? 'corrido' : 'zapata'} ${c.ancho.toFixed(2)} m`)),
      cantidad: plural(r.cimientos.length, 'elemento', 'elementos'),
    },
  ];

  if (datos?.sistema === 'confinada') {
    filas.push({
      id: 'densidad',
      label: 'Densidad de muros',
      valor: `X ${r.cargas.densidadMurosX.toFixed(2)}% · Y ${r.cargas.densidadMurosY.toFixed(2)}%`,
      cantidad: `mín. E.070 ${r.cargas.densidadMurosMinimaPct.toFixed(2)}% · perfil E.030 asumido ${r.cargas.densidadMurosPerfil}${datos.suelo === 'manual' ? ' (manual conservador)' : ''}`,
    });
  }

  if (datos?.azoteaTransitable === true) {
    filas.push({
      id: 'azotea',
      label: 'Azotea transitable',
      valor: 'Sobrecarga de uso 200 kg/m²',
      cantidad: 'revisión de accesos, parapetos e impermeabilización',
    });
  }

  if (r.escalera) {
    const e = r.escalera;
    filas.push({
      id: 'escalera',
      label: 'Escalera',
      valor: `${e.huellas} huellas · contrahuella ${e.contrahuella.toFixed(1)} cm`,
      cantidad: '1 tramo · incremento incluido en balance global',
    });
  }

  return filas;
}

export function contarChequeos(chequeos: Chequeo[]): Record<EstadoChequeo, number> {
  return chequeos.reduce<Record<EstadoChequeo, number>>(
    (conteo, chequeo) => {
      conteo[chequeo.estado] += 1;
      return conteo;
    },
    { ok: 0, warn: 0, bad: 0, info: 0 },
  );
}

export function textoIngeniero(datos: DatosCasa, r: ResultadoModelo): string {
  const medidas = filasResumen(r, datos);
  const alertas = r.chequeos.filter(c => c.estado === 'bad' || c.estado === 'warn');
  const suelo = SUELO_ETIQUETA[datos.suelo];
  const pa = datos.pa ? ` · q_adm ${datos.pa.toFixed(2)} kg/cm²` : '';
  const omitidos = datos.muros?.omitidos ?? [];
  const vanoTotal = Object.values(datos.muros?.vanos ?? {}).reduce((s, v) => s + v, 0);
  const detalleMuros = `Muros: ${omitidos.length > 0 ? `${omitidos.length} tramo(s) omitido(s)` : 'todos los tramos activos'} · vanos declarados ${vanoTotal.toFixed(2)} m · azotea ${datos.azoteaTransitable === true ? 'transitable (200 kg/m²)' : 'no transitable (100 kg/m²)'}`;

  return [
    `DATOS PARA MI INGENIERO — ${datos.nombre.toUpperCase()}`,
    `Casa de ${datos.pisos} piso(s) · ${datos.sistema === 'confinada' ? 'albañilería confinada' : 'pórticos'}`,
    `Planta: ${datos.largo.toFixed(2)} × ${datos.ancho.toFixed(2)} m · ${datos.nPanosX} × ${datos.nPanosY} paños · área ${(datos.largo * datos.ancho).toFixed(1)} m²`,
    `Altura entre pisos: ${datos.alturaPiso.toFixed(2)} m · f'c ${datos.fc} kg/cm² · zona sísmica ${datos.zonaSismica}`,
    `Suelo: ${suelo}${pa}`,
    detalleMuros,
    '',
    'MEDIDAS PREDIMENSIONADAS (ORIENTATIVAS)',
    ...medidas.map(m => `- ${m.label}: ${m.valor} (${m.cantidad})`),
    '',
    'CARGAS ESTIMADAS',
    `- Área construida: ${r.cargas.areaConstruida.toFixed(1)} m²`,
    `- Carga de servicio: ${(r.cargas.cargaServicioTotal / 1000).toFixed(1)} t`,
    `- Carga última: ${(r.cargas.cargaUltimaTotal / 1000).toFixed(1)} t`,
    '- Desglose (t):',
    `  · Losa muerta (E.020 + acabados + tabiques): ${(r.cargas.cargaLosaMuerta / 1000).toFixed(1)}`,
    `  · Losa viva: ${(r.cargas.cargaLosaViva / 1000).toFixed(1)}`,
    `  · Vigas: ${(r.cargas.cargaVigas / 1000).toFixed(1)}`,
    `  · Muros (longitud neta): ${(r.cargas.cargaMuros / 1000).toFixed(1)}`,
    `  · Columnas: ${(r.cargas.cargaColumnas / 1000).toFixed(1)}`,
    `  · Escalera muerta (incremento): ${(r.cargas.cargaEscaleraMuerta / 1000).toFixed(1)}`,
    `  · Escalera viva (incremento): ${(r.cargas.cargaEscaleraViva / 1000).toFixed(1)}`,
    '',
    'ALERTAS DEL MODELO',
    ...(alertas.length > 0
      ? alertas.map(a => `- [${a.estado.toUpperCase()}] ${a.titulo}: ${a.detalle}`)
      : ['- Sin alertas rojas ni amarillas en los chequeos internos.']),
    '',
    'CHECKLIST PARA LA REVISIÓN',
    '- Estructuración y regularidad en planta y elevación.',
    '- Losa: espesor, dirección de viguetas y deflexión.',
    '- Vigas: sección, soleras sobre muro (E.070), tramos sin muro (E.060) y deflexión.',
    '- Columnas: sección, carga axial y confinamiento.',
    '- Muros: densidad con longitud neta, vanos/dinteles y esbeltez (E.070).',
    '- Cimentación: estudio de suelos, q_adm y zapatas.',
    '- Sismo: cortante basal, derivas y torsión (E.030).',
    '- Refuerzo y detalles (E.060/E.070).',
    ...(datos.azoteaTransitable === true
      ? ['- Azotea transitable: accesos, parapetos, impermeabilización y refuerzo.']
      : []),
    '',
    `Reglas ${r.reglasVersion} (por validar). Esto NO es un diseño estructural ni reemplaza planos firmados.`,
    'Necesito revisión estructural y planos antes de comprar material.',
  ].join('\n');
}
