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

  return errores;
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

  for (const viga of vigas) {
    const esPerimetro = viga.dir === 'x'
      ? viga.ejeFijo === 0 || viga.ejeFijo === datos.nPanosY
      : viga.ejeFijo === 0 || viga.ejeFijo === datos.nPanosX;

    // En albañilería confinada se asume muro en todos los ejes; en pórticos,
    // solo tabiques de fachada. El usuario podrá apagar ejes en una fase
    // posterior.
    if (datos.sistema === 'confinada' || esPerimetro) {
      muros.push({
        id: `M-${viga.id}`,
        vigaId: viga.id,
        dir: viga.dir,
        x0: viga.x0,
        y0: viga.y0,
        x1: viga.x1,
        y1: viga.y1,
        longitud: viga.luz,
        espesor: MURO.espesorSoga,
      });
    }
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
