/**
 * Geometría del modelo: convierte los datos de la casa en ejes, paños,
 * columnas, vigas, muros y cimientos.
 *
 * Regla de una losa aligerada unidireccional: las viguetas corren en la
 * dirección corta del paño y solo las vigas perpendiculares a ellas reciben
 * carga de losa. Las vigas paralelas reciben únicamente su peso propio (y el
 * muro si el sistema es de pórticos).
 */

import { ENVOLVENTE, ESCALERA, MURO } from '../reglas/reglas';
import type {
  CimientoGeometria,
  ColumnaGeometria,
  DatosCasa,
  Direccion,
  EjeEstructural,
  ElementosEstructurales,
  EscaleraGeometria,
  ModeloEstructural,
  MuroGeometria,
  NivelEstructural,
  PanoEstructural,
  PlantaEstructural,
  PosicionColumna,
  VigaGeometria,
} from './tipos';

const TOL = 1e-9;

export function validarDatosCasa(d: DatosCasa): string[] {
  const errores: string[] = [];

  if (!Number.isFinite(d.largo) || d.largo <= 0) errores.push('El largo debe ser mayor a cero.');
  if (!Number.isFinite(d.ancho) || d.ancho <= 0) errores.push('El ancho debe ser mayor a cero.');
  if (!Number.isInteger(d.nPanosX) || d.nPanosX < 1 || d.nPanosX > ENVOLVENTE.panosMaximos) {
    errores.push(`Los paños en X deben ser enteros entre 1 y ${ENVOLVENTE.panosMaximos}.`);
  }
  if (!Number.isInteger(d.nPanosY) || d.nPanosY < 1 || d.nPanosY > ENVOLVENTE.panosMaximos) {
    errores.push(`Los paños en Y deben ser enteros entre 1 y ${ENVOLVENTE.panosMaximos}.`);
  }
  if (Number(d.pisos) !== 1 && Number(d.pisos) !== 2) {
    errores.push('La app predimensiona casas de 1 o 2 pisos. Para 3 pisos o más se requiere un ingeniero.');
  }
  if (d.sistema !== 'confinada' && d.sistema !== 'porticos') {
    errores.push('El sistema debe ser "confinada" o "porticos".');
  }
  if (d.alturaPiso < ENVOLVENTE.alturaPisoMinima || d.alturaPiso > ENVOLVENTE.alturaPisoMaxima) {
    errores.push(
      `La altura entre pisos debe estar entre ${ENVOLVENTE.alturaPisoMinima} y ${ENVOLVENTE.alturaPisoMaxima} m.`,
    );
  }
  if (d.suelo === 'manual' && (!d.pa || d.pa <= 0)) {
    errores.push('Si el suelo es manual, indica la presión admisible en kg/cm².');
  }
  if (![1, 2, 3, 4].includes(Number(d.zonaSismica))) {
    errores.push('La zona sísmica debe ser 1, 2, 3 o 4.');
  }
  if (![175, 210, 245, 280].includes(Number(d.fc))) {
    errores.push("f'c debe ser 175, 210, 245 o 280 kg/cm².");
  }

  validarEjes(d.ejesX, d.nPanosX, d.largo, 'X', errores);
  validarEjes(d.ejesY, d.nPanosY, d.ancho, 'Y', errores);

  const baseOk = errores.length === 0;
  const configOk = validarConfigMuros(d, errores);

  if (baseOk && configOk && d.muros !== undefined) {
    try {
      const ejesX = construirEjes(d.largo, d.nPanosX, 'x', d.ejesX);
      const ejesY = construirEjes(d.ancho, d.nPanosY, 'y', d.ejesY);
      const panos = construirPanos(ejesX, ejesY, d.nPanosX, d.nPanosY);
      const vigas = construirVigas(ejesX, ejesY, panos, d);
      const candidatos = new Map(
        vigas
          .filter(viga => esCandidatoMuro(viga, d))
          .map(viga => [viga.id, viga]),
      );

      for (const id of d.muros.omitidos ?? []) {
        if (!candidatos.has(id)) {
          errores.push(`El muro omitido "${id}" no corresponde a un tramo de muro válido.`);
        }
      }
      for (const [id, vano] of Object.entries(d.muros.vanos ?? {})) {
        const viga = candidatos.get(id);
        if (!viga) {
          errores.push(`El vano "${id}" no corresponde a un tramo de muro válido.`);
          continue;
        }
        if (vano > viga.luz + TOL) {
          errores.push(
            `El vano de ${vano.toFixed(2)} m en "${id}" supera la longitud del tramo (${viga.luz.toFixed(2)} m).`,
          );
        }
      }
    } catch {
      // Si una dimensión base no permite construir la geometría, los errores
      // base ya explican el problema y no agregamos ruido aquí.
    }
  }

  return errores;
}

function validarConfigMuros(d: DatosCasa, errores: string[]): boolean {
  let ok = true;
  const muros = d.muros as unknown;
  if (muros !== undefined) {
    if (typeof muros !== 'object' || muros === null || Array.isArray(muros)) {
      errores.push('La configuración de muros debe ser un objeto.');
      ok = false;
    } else {
      const config = muros as Record<string, unknown>;
      if (config.omitidos !== undefined) {
        if (!Array.isArray(config.omitidos) || !config.omitidos.every(id => typeof id === 'string')) {
          errores.push('La lista de muros omitidos debe contener IDs de viga válidos.');
          ok = false;
        }
      }
      if (config.vanos !== undefined) {
        if (
          typeof config.vanos !== 'object'
          || config.vanos === null
          || Array.isArray(config.vanos)
        ) {
          errores.push('Los vanos deben ser un objeto con ancho en metros por viga.');
          ok = false;
        } else {
          for (const [id, valor] of Object.entries(config.vanos as Record<string, unknown>)) {
            if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0) {
              errores.push(`El vano de "${id}" debe ser un número mayor o igual a cero.`);
              ok = false;
            }
          }
        }
      }
    }
  }
  if (d.azoteaTransitable !== undefined && typeof d.azoteaTransitable !== 'boolean') {
    errores.push('El indicador de azotea transitable debe ser verdadero o falso.');
    ok = false;
  }
  return ok;
}

function esCandidatoMuro(viga: VigaGeometria, datos: DatosCasa): boolean {
  if (datos.sistema === 'confinada') return true;
  return viga.dir === 'x'
    ? viga.ejeFijo === 0 || viga.ejeFijo === datos.nPanosY
    : viga.ejeFijo === 0 || viga.ejeFijo === datos.nPanosX;
}

export interface MuroCandidato {
  vigaId: string;
  muroId: string;
  dir: Direccion;
  ejeFijo: number;
  desde: number;
  hasta: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  longitud: number;
  etiqueta: string;
  grupo: string;
}

/**
 * Catálogo de tramos donde puede existir muro: todos los ejes en albañilería
 * confinada y solo el perímetro en pórticos. Lo usan el wizard y el tablero.
 */
export function catalogoMuros(datos: DatosCasa): MuroCandidato[] {
  const errores = validarDatosCasa(datos);
  if (errores.length > 0) {
    throw new Error(`Datos de la casa inválidos: ${errores.join(' ')}`);
  }
  const ejesX = construirEjes(datos.largo, datos.nPanosX, 'x', datos.ejesX);
  const ejesY = construirEjes(datos.ancho, datos.nPanosY, 'y', datos.ejesY);
  const panos = construirPanos(ejesX, ejesY, datos.nPanosX, datos.nPanosY);
  const vigas = construirVigas(ejesX, ejesY, panos, datos);

  return vigas
    .filter(viga => esCandidatoMuro(viga, datos))
    .map(viga => {
      const eje = viga.dir === 'x' ? `Y${viga.ejeFijo + 1}` : `X${viga.ejeFijo + 1}`;
      const desde = viga.dir === 'x' ? `X${viga.desde + 1}` : `Y${viga.desde + 1}`;
      const hasta = viga.dir === 'x' ? `X${viga.hasta + 1}` : `Y${viga.hasta + 1}`;
      return {
        vigaId: viga.id,
        muroId: `M-${viga.id}`,
        dir: viga.dir,
        ejeFijo: viga.ejeFijo,
        desde: viga.desde,
        hasta: viga.hasta,
        x0: viga.x0,
        y0: viga.y0,
        x1: viga.x1,
        y1: viga.y1,
        longitud: viga.luz,
        etiqueta: `Eje ${eje} · tramo ${desde}–${hasta}`,
        grupo: viga.dir === 'x'
          ? 'Muros en X (sobre ejes Y)'
          : 'Muros en Y (sobre ejes X)',
      };
    });
}

function validarEjes(
  ejes: number[] | undefined,
  nPanos: number,
  total: number,
  nombre: string,
  errores: string[],
): void {
  if (!ejes) return;
  if (ejes.length !== nPanos + 1) {
    errores.push(`Los ejes ${nombre} deben tener ${nPanos + 1} posiciones.`);
    return;
  }
  if (Math.abs(ejes[0]) > TOL) errores.push(`El primer eje ${nombre} debe estar en 0.`);
  if (Math.abs(ejes[ejes.length - 1] - total) > TOL) {
    errores.push(`El último eje ${nombre} debe coincidir con la dimensión total (${total} m).`);
  }
  for (let i = 1; i < ejes.length; i++) {
    if (!Number.isFinite(ejes[i]) || ejes[i] <= ejes[i - 1] + TOL) {
      errores.push(`Los ejes ${nombre} deben ser crecientes y sin posiciones repetidas.`);
      break;
    }
  }
}

export function crearModelo(datos: DatosCasa): ModeloEstructural {
  const errores = validarDatosCasa(datos);
  if (errores.length > 0) {
    throw new Error(`Datos de la casa inválidos: ${errores.join(' ')}`);
  }

  const ejesX = construirEjes(datos.largo, datos.nPanosX, 'x', datos.ejesX);
  const ejesY = construirEjes(datos.ancho, datos.nPanosY, 'y', datos.ejesY);
  const panos = construirPanos(ejesX, ejesY, datos.nPanosX, datos.nPanosY);
  const columnas = construirColumnas(ejesX, ejesY);
  const vigas = construirVigas(ejesX, ejesY, panos, datos);
  const muros = construirMuros(vigas, datos);
  const cimientos = construirCimientos(muros, columnas, datos);
  const escalera = datos.escalera ? construirEscalera(panos) : undefined;

  const planta: PlantaEstructural = {
    ejesX,
    ejesY,
    panos,
    area: datos.largo * datos.ancho,
  };

  const niveles: NivelEstructural[] = Array.from({ length: datos.pisos }, (_, i) => ({
    id: `N${i + 1}`,
    indice: i,
    cota: (i + 1) * datos.alturaPiso,
    tipo: i === datos.pisos - 1 ? 'azotea' : 'piso',
  }));

  const elementos: ElementosEstructurales = {
    columnas,
    vigas,
    muros,
    cimientos,
    escalera,
  };

  return { schema: 2, datos, planta, niveles, elementos };
}

function construirEjes(
  total: number,
  nPanos: number,
  dir: Direccion,
  personalizados?: number[],
): EjeEstructural[] {
  const posiciones = personalizados && personalizados.length > 0
    ? [...personalizados]
    : Array.from({ length: nPanos + 1 }, (_, i) => (total * i) / nPanos);

  return posiciones.map((pos, i) => ({
    id: `${dir.toUpperCase()}${i + 1}`,
    dir,
    pos,
    indice: i,
  }));
}

function construirPanos(
  ejesX: EjeEstructural[],
  ejesY: EjeEstructural[],
  nPanosX: number,
  nPanosY: number,
): PanoEstructural[] {
  const panos: PanoEstructural[] = [];

  for (let iy = 0; iy < nPanosY; iy++) {
    for (let ix = 0; ix < nPanosX; ix++) {
      const x0 = ejesX[ix].pos;
      const x1 = ejesX[ix + 1].pos;
      const y0 = ejesY[iy].pos;
      const y1 = ejesY[iy + 1].pos;
      const anchoX = x1 - x0;
      const anchoY = y1 - y0;
      const direccionViguetas: Direccion = anchoX <= anchoY ? 'x' : 'y';

      panos.push({
        id: `P-${ix + 1}-${iy + 1}`,
        ix,
        iy,
        x0,
        x1,
        y0,
        y1,
        anchoX,
        anchoY,
        luzCorta: Math.min(anchoX, anchoY),
        luzLarga: Math.max(anchoX, anchoY),
        direccionViguetas,
      });
    }
  }

  return panos;
}

function construirColumnas(ejesX: EjeEstructural[], ejesY: EjeEstructural[]): ColumnaGeometria[] {
  const columnas: ColumnaGeometria[] = [];
  const ultimoX = ejesX.length - 1;
  const ultimoY = ejesY.length - 1;

  for (let iy = 0; iy <= ultimoY; iy++) {
    for (let ix = 0; ix <= ultimoX; ix++) {
      const enBordeX = ix === 0 || ix === ultimoX;
      const enBordeY = iy === 0 || iy === ultimoY;
      const posicion: PosicionColumna = enBordeX && enBordeY
        ? 'esquina'
        : enBordeX || enBordeY
          ? 'borde'
          : 'centro';

      columnas.push({
        id: `C-${ix + 1}-${iy + 1}`,
        ix,
        iy,
        x: ejesX[ix].pos,
        y: ejesY[iy].pos,
        posicion,
        areaTributaria: areaTributariaNodo(ejesX, ejesY, ix, iy),
      });
    }
  }

  return columnas;
}

/** Área tributaria por el método de las medias luces. */
function areaTributariaNodo(
  ejesX: EjeEstructural[],
  ejesY: EjeEstructural[],
  ix: number,
  iy: number,
): number {
  const izquierda = ix > 0 ? ejesX[ix].pos - ejesX[ix - 1].pos : 0;
  const derecha = ix < ejesX.length - 1 ? ejesX[ix + 1].pos - ejesX[ix].pos : 0;
  const abajo = iy > 0 ? ejesY[iy].pos - ejesY[iy - 1].pos : 0;
  const arriba = iy < ejesY.length - 1 ? ejesY[iy + 1].pos - ejesY[iy].pos : 0;
  return ((izquierda + derecha) / 2) * ((abajo + arriba) / 2);
}

function construirVigas(
  ejesX: EjeEstructural[],
  ejesY: EjeEstructural[],
  panos: PanoEstructural[],
  datos: DatosCasa,
): VigaGeometria[] {
  const vigas: VigaGeometria[] = [];
  const porPano = new Map(panos.map(p => [`${p.ix}-${p.iy}`, p]));

  // Vigas que corren en X, una por cada línea Y.
  for (let iy = 0; iy <= datos.nPanosY; iy++) {
    for (let ix = 0; ix < datos.nPanosX; ix++) {
      vigas.push({
        id: `VX-${ix + 1}-${iy + 1}`,
        dir: 'x',
        ejeFijo: iy,
        desde: ix,
        hasta: ix + 1,
        x0: ejesX[ix].pos,
        y0: ejesY[iy].pos,
        x1: ejesX[ix + 1].pos,
        y1: ejesY[iy].pos,
        luz: ejesX[ix + 1].pos - ejesX[ix].pos,
        bTributaria: bTributariaViga('x', ix, iy, porPano),
      });
    }
  }

  // Vigas que corren en Y, una por cada línea X.
  for (let ix = 0; ix <= datos.nPanosX; ix++) {
    for (let iy = 0; iy < datos.nPanosY; iy++) {
      vigas.push({
        id: `VY-${ix + 1}-${iy + 1}`,
        dir: 'y',
        ejeFijo: ix,
        desde: iy,
        hasta: iy + 1,
        x0: ejesX[ix].pos,
        y0: ejesY[iy].pos,
        x1: ejesX[ix].pos,
        y1: ejesY[iy + 1].pos,
        luz: ejesY[iy + 1].pos - ejesY[iy].pos,
        bTributaria: bTributariaViga('y', ix, iy, porPano),
      });
    }
  }

  return vigas;
}

/**
 * Ancho tributario de una viga. Solo suma los paños cuyas viguetas son
 * perpendiculares a la viga (es decir, los que realmente apoyan en ella).
 */
function bTributariaViga(
  dir: Direccion,
  ix: number,
  iy: number,
  porPano: Map<string, PanoEstructural>,
): number {
  let b = 0;

  if (dir === 'x') {
    const arriba = porPano.get(`${ix}-${iy - 1}`);
    const abajo = porPano.get(`${ix}-${iy}`);
    if (arriba && arriba.direccionViguetas === 'y') b += arriba.anchoY / 2;
    if (abajo && abajo.direccionViguetas === 'y') b += abajo.anchoY / 2;
  } else {
    const izquierda = porPano.get(`${ix - 1}-${iy}`);
    const derecha = porPano.get(`${ix}-${iy}`);
    if (izquierda && izquierda.direccionViguetas === 'x') b += izquierda.anchoX / 2;
    if (derecha && derecha.direccionViguetas === 'x') b += derecha.anchoX / 2;
  }

  return b;
}

function construirMuros(vigas: VigaGeometria[], datos: DatosCasa): MuroGeometria[] {
  const muros: MuroGeometria[] = [];
  const omitidos = new Set(datos.muros?.omitidos ?? []);

  for (const viga of vigas) {
    // En albañilería confinada se asume muro en todos los ejes; en pórticos,
    // solo tabiques de fachada. El usuario puede apagar tramos y declarar vanos.
    if (!esCandidatoMuro(viga, datos)) continue;
    if (omitidos.has(viga.id)) continue;

    const vanoRaw = datos.muros?.vanos?.[viga.id] ?? 0;
    const vano = Math.min(viga.luz, Math.max(0, Number.isFinite(vanoRaw) ? vanoRaw : 0));
    const longitudNeta = Math.max(0, viga.luz - vano);

    muros.push({
      id: `M-${viga.id}`,
      vigaId: viga.id,
      dir: viga.dir,
      x0: viga.x0,
      y0: viga.y0,
      x1: viga.x1,
      y1: viga.y1,
      longitud: viga.luz,
      vano,
      longitudNeta,
      espesor: MURO.espesorSoga,
    });
  }

  return muros;
}

function construirCimientos(
  muros: MuroGeometria[],
  columnas: ColumnaGeometria[],
  datos: DatosCasa,
): CimientoGeometria[] {
  if (datos.sistema === 'confinada') {
    return muros.map(muro => ({
      id: `F-${muro.id}`,
      tipo: 'corrido' as const,
      refId: muro.id,
      dir: muro.dir,
      x0: muro.x0,
      y0: muro.y0,
      x1: muro.x1,
      y1: muro.y1,
      longitud: muro.longitud,
    }));
  }

  return columnas.map(columna => ({
    id: `Z-${columna.id}`,
    tipo: 'zapata' as const,
    refId: columna.id,
    x: columna.x,
    y: columna.y,
  }));
}

function construirEscalera(panos: PanoEstructural[]): EscaleraGeometria | undefined {
  if (panos.length === 0) return undefined;
  const pano = panos[0];
  const ancho = Math.min(
    ESCALERA.anchoMaximo,
    Math.max(ESCALERA.anchoMinimo, Math.min(pano.anchoX, pano.anchoY) - 0.2),
  );

  return {
    panoId: pano.id,
    x0: pano.x0 + 0.1,
    y0: pano.y0 + 0.1,
    ancho: Math.floor(ancho * 100) / 100,
    largo: Math.max(0.5, Math.max(pano.anchoX, pano.anchoY) - 0.2),
  };
}

/**
 * Parte un muro en sus tramos sólidos dejando un vano centrado de ancho
 * `vano`. Se usa para dibujar el hueco real en 2D y 3D.
 */
export function segmentosSolidoMuro(
  muro: Pick<MuroGeometria, 'x0' | 'y0' | 'x1' | 'y1' | 'longitud' | 'vano'>,
): Array<{ x0: number; y0: number; x1: number; y1: number }> {
  const longitud = muro.longitud;
  if (!(longitud > TOL)) return [];
  const vano = Math.min(longitud, Math.max(0, muro.vano ?? 0));
  if (vano <= TOL) {
    return [{ x0: muro.x0, y0: muro.y0, x1: muro.x1, y1: muro.y1 }];
  }
  if (vano >= longitud - TOL) return [];

  const ux = (muro.x1 - muro.x0) / longitud;
  const uy = (muro.y1 - muro.y0) / longitud;
  const solido = (longitud - vano) / 2;
  const punto = (s: number) => ({
    x: muro.x0 + ux * s,
    y: muro.y0 + uy * s,
  });
  const p1 = punto(solido);
  const p2 = punto(solido + vano);

  return [
    { x0: muro.x0, y0: muro.y0, x1: p1.x, y1: p1.y },
    { x0: p2.x, y0: p2.y, x1: muro.x1, y1: muro.y1 },
  ];
}
