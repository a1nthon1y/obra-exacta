/**
 * Chequeos de sistema del modelo predimensionado.
 *
 * No reemplazan un análisis estructural: verifican consistencia, mínimos
 * normativos y que el modelo no se haya salido de la envolvente. Cualquier
 * chequeo en `bad` hace que la app derive a un ingeniero.
 */

import { CIMIENTO, COLUMNA, ENVOLVENTE, ESCALERA, LOSA, MURO, VIGA } from '../reglas/reglas';
import { cargaEscaleraIncremental, cargaLosa, redondearArriba } from './cargas';
import { calcularDensidadMuros } from './densidad';
import type {
  Chequeo,
  CimientoPredimensionado,
  ColumnaPredimensionada,
  EscaleraPredimensionada,
  EstadoChequeo,
  LosaPredimensionada,
  ModeloEstructural,
  MuroPredimensionado,
  VigaPredimensionada,
} from './tipos';

export interface ParcialModelo {
  losas: LosaPredimensionada[];
  vigas: VigaPredimensionada[];
  columnas: ColumnaPredimensionada[];
  muros: MuroPredimensionado[];
  cimientos: CimientoPredimensionado[];
  escalera?: EscaleraPredimensionada;
}

function chequeo(
  id: string,
  titulo: string,
  estado: EstadoChequeo,
  detalle: string,
  norma?: string,
): Chequeo {
  return { id, titulo, estado, detalle, norma };
}

function porcentajeDiferencia(a: number, b: number): number {
  const base = Math.max(Math.abs(a), Math.abs(b), 1);
  return Math.abs(a - b) / base;
}

export function verificarModelo(modelo: ModeloEstructural, parcial: ParcialModelo): Chequeo[] {
  const { datos, planta, niveles } = modelo;
  const chequeos: Chequeo[] = [];

  // ── Losas ──────────────────────────────────────────────────────────────────
  for (const losa of parcial.losas) {
    const problemas: string[] = [];
    if (losa.luz > LOSA.luzMaxima + 1e-9) {
      problemas.push(`luz de vigueta ${losa.luz.toFixed(2)} m > ${LOSA.luzMaxima} m`);
    }
    if (losa.espesor < LOSA.espesorMinimo - 1e-9) {
      problemas.push(`espesor ${losa.espesor} cm < mínimo ${LOSA.espesorMinimo} cm`);
    }

    // La tabla práctica lleva 22 cm hasta 5.5 m. En el tramo 5.0–5.5 m la
    // deflexión de una losa simplemente apoyada puede gobernar; avisamos sin
    // bloquear el modelo (el informe de referencia usa 25 cm para 5.25 m).
    const avisoDeflexion = losa.espesor === LOSA.avisoDeflexionEspesor
      && losa.luz > LOSA.avisoDeflexionLuz + 1e-9;
    const estado: EstadoChequeo = problemas.length > 0
      ? 'bad'
      : avisoDeflexion
        ? 'warn'
        : 'ok';

    chequeos.push(chequeo(
      `losa-${losa.panoId}`,
      `Losa ${losa.panoId}`,
      estado,
      problemas.length > 0
        ? problemas.join('; ')
        : avisoDeflexion
          ? `Losa de ${losa.espesor} cm para luz ${losa.luz.toFixed(2)} m: cumple la tabla práctica (≤5.5 m), pero está cerca del límite. Para losa simplemente apoyada, E.060 pediría ~L/20 (${((losa.luz * 100) / 20).toFixed(0)} cm). Revisa la deflexión con un ingeniero; si puedes, usa 25 cm.`
          : `Viguetas en ${losa.direccionViguetas.toUpperCase()}, luz ${losa.luz.toFixed(2)} m, espesor ${losa.espesor} cm.`,
      'RNE E.060',
    ));
  }

  // ── Vigas ──────────────────────────────────────────────────────────────────
  const luzMaximaViga = datos.sistema === 'confinada'
    ? VIGA.luzMaximaConfinada
    : VIGA.luzMaximaPorticos;
  const losaPorPano = new Map(parcial.losas.map(l => [l.panoId, l]));
  const geometriaViga = new Map(modelo.elementos.vigas.map(g => [g.id, g]));
  const espesorAdyacenteViga = (viga: VigaPredimensionada): number => {
    const g = geometriaViga.get(viga.vigaId);
    if (!g) return LOSA.espesorMinimo;
    const ids: string[] = [];
    if (g.dir === 'x') {
      ids.push(`P-${g.desde + 1}-${g.ejeFijo}`);
      ids.push(`P-${g.desde + 1}-${g.ejeFijo + 1}`);
    } else {
      ids.push(`P-${g.ejeFijo}-${g.desde + 1}`);
      ids.push(`P-${g.ejeFijo + 1}-${g.desde + 1}`);
    }
    let max = 0;
    for (const id of ids) {
      const losa = losaPorPano.get(id);
      if (losa && losa.espesor > max) max = losa.espesor;
    }
    return max > 0 ? max : LOSA.espesorMinimo;
  };

  for (const viga of parcial.vigas) {
    const problemas: string[] = [];
    const tipo = viga.tipo ?? (datos.sistema === 'confinada' ? 'solera' : 'viga');
    const esSolera = datos.sistema === 'confinada' && tipo === 'solera';
    const esFlexuralConfinada = datos.sistema === 'confinada' && tipo === 'viga';
    const divisorDeflexion = esSolera
      ? VIGA.divisorDeflexionConfinada
      : datos.sistema === 'confinada'
        ? VIGA.divisorDeflexionConfinada
        : VIGA.divisorDeflexionPorticos;
    const hMinima = (viga.luz * 100) / divisorDeflexion;

    if (viga.luz > luzMaximaViga + 1e-9) {
      problemas.push(`luz ${viga.luz.toFixed(2)} m > ${luzMaximaViga} m`);
    }
    if (viga.h > VIGA.hMaxima + 1e-9) {
      problemas.push(`peralte ${viga.h} cm > ${VIGA.hMaxima} cm`);
    }

    if (esSolera) {
      const espesorLosa = espesorAdyacenteViga(viga);
      const hMinimaSolera = Math.max(
        VIGA.hMinimaConfinada,
        redondearArriba(espesorLosa, VIGA.redondeo),
      );
      if (viga.h < hMinimaSolera - 1e-9) {
        problemas.push(
          `peralte ${viga.h} cm < mínimo de solera ${hMinimaSolera} cm (losa adyacente ${espesorLosa.toFixed(1)} cm, mínimo ${VIGA.hMinimaConfinada} cm)`,
        );
      }
      chequeos.push(chequeo(
        `viga-${viga.vigaId}`,
        `Solera ${viga.vigaId}`,
        problemas.length > 0 ? 'bad' : 'ok',
        problemas.length > 0
          ? problemas.join('; ')
          : `${viga.b}×${viga.h} cm, solera sobre muro para luz ${viga.luz.toFixed(2)} m; espesor de losa adyacente ${espesorLosa.toFixed(1)} cm; cumple h ≥ losa y ≥ ${VIGA.hMinimaConfinada} cm (no se usa L/${divisorDeflexion} para soleras).`,
        'RNE E.070 Art. 20.4',
      ));
    } else if (esFlexuralConfinada) {
      if (viga.h < hMinima - 1e-9) {
        problemas.push(`peralte ${viga.h} cm < L/${divisorDeflexion} = ${hMinima.toFixed(1)} cm`);
      }
      chequeos.push(chequeo(
        `viga-${viga.vigaId}`,
        `Viga ${viga.vigaId}`,
        problemas.length > 0 ? 'bad' : 'ok',
        problemas.length > 0
          ? problemas.join('; ')
          : `${viga.b}×${viga.h} cm, viga flexural en tramo sin muro, luz ${viga.luz.toFixed(2)} m; cumple h ≥ L/${divisorDeflexion}.`,
        'RNE E.060',
      ));
      chequeos.push(chequeo(
        `viga-sin-muro-${viga.vigaId}`,
        `Tramo sin muro ${viga.vigaId}`,
        'warn',
        `Sin muro portante en albañilería confinada: el tramo se predimensiona como viga flexural (${viga.b}×${viga.h} cm, h ≥ L/${VIGA.divisorDeflexionConfinada}). Revisa dintel, arranque de muro, continuidad y cimentación de las columnas con un ingeniero; no es un diseño de viga.`,
        'RNE E.060 / E.070',
      ));
    } else {
      if (viga.h < hMinima - 1e-9) {
        problemas.push(`peralte ${viga.h} cm < L/${divisorDeflexion} = ${hMinima.toFixed(1)} cm`);
      }
      chequeos.push(chequeo(
        `viga-${viga.vigaId}`,
        `Viga ${viga.vigaId}`,
        problemas.length > 0 ? 'bad' : 'ok',
        problemas.length > 0
          ? problemas.join('; ')
          : `${viga.b}×${viga.h} cm para luz ${viga.luz.toFixed(2)} m; cumple L/${divisorDeflexion}.`,
        'RNE E.060',
      ));
    }
  }

  // ── Columnas ───────────────────────────────────────────────────────────────
  const bMinima = datos.sistema === 'confinada'
    ? COLUMNA.bMinimaConfinada
    : COLUMNA.ladoMinimoPorticos;
  const hMinima = datos.sistema === 'confinada'
    ? COLUMNA.hMinimaConfinada
    : COLUMNA.ladoMinimoPorticos;

  for (const columna of parcial.columnas) {
    const problemas: string[] = [];
    if (columna.b < bMinima - 1e-9) problemas.push(`b ${columna.b} cm < ${bMinima} cm`);
    if (columna.h < hMinima - 1e-9) problemas.push(`h ${columna.h} cm < ${hMinima} cm`);
    if (columna.b > COLUMNA.ladoMaximo + 1e-9 || columna.h > COLUMNA.ladoMaximo + 1e-9) {
      problemas.push(`sección mayor a ${COLUMNA.ladoMaximo} cm`);
    }

    if (datos.sistema === 'porticos') {
      const ag = columna.b * columna.h;
      const agRequerida = (columna.cargaUltima * 1000) / (COLUMNA.factorFc * datos.fc);
      if (ag < agRequerida - 1e-9) {
        problemas.push(`Ag ${ag} cm² < Pu/(0.25 f'c) = ${agRequerida.toFixed(0)} cm²`);
      }
    }

    chequeos.push(chequeo(
      `columna-${columna.columnaId}`,
      `Columna ${columna.columnaId}`,
      problemas.length > 0 ? 'bad' : 'ok',
      problemas.length > 0
        ? problemas.join('; ')
        : `${columna.b}×${columna.h} cm; área tributaria ${columna.areaTributaria.toFixed(1)} m²; carga de servicio ${columna.cargaServicio.toFixed(1)} t.`,
      datos.sistema === 'confinada' ? 'RNE E.070' : 'RNE E.060',
    ));
  }

  // ── Muros ──────────────────────────────────────────────────────────────────
  for (const muro of parcial.muros) {
    const problemas: string[] = [];
    const vano = muro.vano ?? 0;
    const neta = muro.longitudNeta ?? Math.max(0, muro.longitud - vano);
    if (muro.espesor < MURO.espesorMinimo - 1e-9) {
      problemas.push(`espesor ${muro.espesor.toFixed(2)} m < ${MURO.espesorMinimo} m`);
    }
    if (muro.esbeltez > MURO.esbeltezMaxima + 1e-9) {
      problemas.push(`H/e ${muro.esbeltez.toFixed(1)} > ${MURO.esbeltezMaxima}`);
    }
    const estado: EstadoChequeo = problemas.length > 0
      ? 'bad'
      : muro.esbeltez > MURO.esbeltezAviso
        ? 'warn'
        : 'ok';

    chequeos.push(chequeo(
      `muro-${muro.muroId}`,
      `Muro ${muro.muroId}`,
      estado,
      problemas.length > 0
        ? problemas.join('; ')
        : `Tramo ${muro.longitud.toFixed(2)} m, vano ${vano.toFixed(2)} m, longitud neta ${neta.toFixed(2)} m; H/e = ${muro.altura.toFixed(2)}/${muro.espesor.toFixed(2)} = ${muro.esbeltez.toFixed(1)}; carga al cimiento ${muro.cargaServicio.toFixed(2)} t/m.`,
      'RNE E.070',
    ));

    if (
      vano > MURO.anchoVanoAviso + 1e-9
      || (muro.longitud > 1e-9 && vano / muro.longitud > MURO.fraccionVanoAviso + 1e-9)
    ) {
      const pct = muro.longitud > 0 ? (vano / muro.longitud) * 100 : 0;
      chequeos.push(chequeo(
        `muro-vano-${muro.muroId}`,
        `Vano en ${muro.muroId}`,
        'warn',
        `Vano total ${vano.toFixed(2)} m (${pct.toFixed(0)}% del tramo ${muro.longitud.toFixed(2)} m): supera el aviso de ${MURO.anchoVanoAviso} m o ${Math.round(MURO.fraccionVanoAviso * 100)}% del tramo. Revisa dinteles, continuidad y arriostre con un ingeniero; el dintel no se diseña en este modelo.`,
        'RNE E.070 / E.060',
      ));
    }

    if (neta < MURO.longitudMinimaPortante - 1e-9) {
      chequeos.push(chequeo(
        `muro-corto-${muro.muroId}`,
        `Muro corto ${muro.muroId}`,
        'warn',
        `Longitud neta ${neta.toFixed(2)} m < ${MURO.longitudMinimaPortante} m: el tramo no aporta a la densidad de muros según E.070 y requiere revisión de un ingeniero.`,
        'RNE E.070',
      ));
    }
  }

  // ── Cimentación ────────────────────────────────────────────────────────────
  for (const cimiento of parcial.cimientos) {
    const problemas: string[] = [];
    if (cimiento.pa <= 0) {
      problemas.push('falta la presión admisible del suelo');
    }
    if (cimiento.tipo === 'corrido') {
      if (cimiento.ancho < CIMIENTO.anchoMinimoCorrido - 1e-9) {
        problemas.push(`ancho ${cimiento.ancho.toFixed(2)} m < ${CIMIENTO.anchoMinimoCorrido} m`);
      }
      if (cimiento.ancho > CIMIENTO.anchoMaximoCorrido + 1e-9) {
        problemas.push(`ancho ${cimiento.ancho.toFixed(2)} m > ${CIMIENTO.anchoMaximoCorrido} m`);
      }
    } else {
      if (cimiento.ancho < CIMIENTO.zapataLadoMinimo - 1e-9) {
        problemas.push(`lado ${cimiento.ancho.toFixed(2)} m < ${CIMIENTO.zapataLadoMinimo} m`);
      }
      if (cimiento.ancho > CIMIENTO.zapataLadoMaximo + 1e-9) {
        problemas.push(`lado ${cimiento.ancho.toFixed(2)} m > ${CIMIENTO.zapataLadoMaximo} m`);
      }
    }

    chequeos.push(chequeo(
      `cimiento-${cimiento.cimientoId}`,
      `Cimiento ${cimiento.cimientoId}`,
      problemas.length > 0 ? 'bad' : 'ok',
      problemas.length > 0
        ? problemas.join('; ')
        : `${cimiento.tipo === 'corrido' ? 'Ancho' : 'Lado'} ${cimiento.ancho.toFixed(2)} m; carga ${cimiento.carga.toFixed(2)} ${cimiento.tipo === 'corrido' ? 't/m' : 't'}; q_adm ${cimiento.pa.toFixed(2)} kg/cm².`,
      'RNE E.050',
    ));
  }

  // ── Sistema y envolvente ───────────────────────────────────────────────────
  if (datos.sistema === 'porticos') {
    chequeos.push(chequeo(
      'sistema-porticos',
      'Sistema de pórticos',
      'bad',
      'En pórticos la sección de vigas y columnas depende del análisis estructural y del sismo. El modelo es solo una referencia; requiere ingeniero.',
      'RNE E.030 / E.060',
    ));
  }

  if (datos.suelo === 'blando') {
    chequeos.push(chequeo(
      'suelo-blando',
      'Suelo blando',
      'bad',
      'Suelo blando, relleno o ladera: la presión admisible y el tipo de cimentación los define el estudio de mecánica de suelos (RNE E.050).',
      'RNE E.050',
    ));
  }

  if (datos.suelo === 'manual' && (!datos.pa || datos.pa <= 0)) {
    chequeos.push(chequeo(
      'suelo-sin-pa',
      'Presión admisible',
      'bad',
      'Falta la presión admisible del suelo para dimensionar la cimentación.',
      'RNE E.050',
    ));
  }

  if (datos.suelo === 'manual') {
    chequeos.push(chequeo(
      'perfil-suelo-manual',
      'Perfil de suelo asumido',
      'info',
      'Ingresaste presión admisible manual sin perfil E.030: para la densidad de muros se asume el perfil S3 (conservador). El estudio de suelos y el ingeniero deben confirmar el perfil real.',
      'RNE E.030 / E.050',
    ));
  }

  if (datos.azoteaTransitable === true) {
    chequeos.push(chequeo(
      'azotea-transitable',
      'Azotea transitable',
      'warn',
      'Se usa sobrecarga de 200 kg/m² para azotea accesible o terraza (RNE E.020). Revisa accesos, parapetos, impermeabilización y refuerzo con un ingeniero; el modelo no diseña esos elementos.',
      'RNE E.020 / E.060',
    ));
  }

  if (Number(datos.pisos) > ENVOLVENTE.pisosMaximos) {
    chequeos.push(chequeo(
      'envolvente-pisos',
      'Número de pisos',
      'bad',
      `La app predimensiona hasta ${ENVOLVENTE.pisosMaximos} pisos. Para 3 o más se requiere un ingeniero.`,
      'Envolvente de producto',
    ));
  }

  if (
    datos.alturaPiso < ENVOLVENTE.alturaPisoMinima - 1e-9 ||
    datos.alturaPiso > ENVOLVENTE.alturaPisoMaxima + 1e-9
  ) {
    chequeos.push(chequeo(
      'envolvente-altura',
      'Altura de piso',
      'bad',
      `La altura entre pisos debe estar entre ${ENVOLVENTE.alturaPisoMinima} y ${ENVOLVENTE.alturaPisoMaxima} m.`,
      'Envolvente de producto',
    ));
  }

  // ── Regularidad en planta ──────────────────────────────────────────────────
  const relacionPlanta = Math.max(datos.largo / datos.ancho, datos.ancho / datos.largo);
  if (relacionPlanta > ENVOLVENTE.relacionPlantaMaxima + 1e-9) {
    chequeos.push(chequeo(
      'regularidad-planta',
      'Relación de planta',
      'bad',
      `La planta es ${relacionPlanta.toFixed(2)}:1 (largo/ancho). Una planta tan alargada puede tener problemas de torsión; requiere ingeniero.`,
      'RNE E.030',
    ));
  } else if (relacionPlanta > ENVOLVENTE.relacionPlantaAviso + 1e-9) {
    chequeos.push(chequeo(
      'regularidad-planta',
      'Relación de planta',
      'warn',
      `La planta es ${relacionPlanta.toFixed(2)}:1. Es alargada: revisa la torsión con un ingeniero.`,
      'RNE E.030',
    ));
  } else {
    chequeos.push(chequeo(
      'regularidad-planta',
      'Relación de planta',
      'ok',
      `Planta ${relacionPlanta.toFixed(2)}:1 dentro del rango regular.`,
      'RNE E.030',
    ));
  }

  const anchosX = planta.panos.map(p => p.anchoX);
  const anchosY = planta.panos.map(p => p.anchoY);
  const relacionPanosX = Math.max(...anchosX) / Math.min(...anchosX);
  const relacionPanosY = Math.max(...anchosY) / Math.min(...anchosY);

  for (const [dir, relacion] of [['X', relacionPanosX], ['Y', relacionPanosY]] as const) {
    if (relacion > ENVOLVENTE.relacionPanosMaxima + 1e-9) {
      chequeos.push(chequeo(
        `regularidad-panos-${dir}`,
        `Paños en ${dir}`,
        'bad',
        `La relación entre el paño mayor y el menor en ${dir} es ${relacion.toFixed(2)}:1; puede generar torsión. Requiere ingeniero.`,
        'RNE E.030',
      ));
    } else if (relacion > ENVOLVENTE.relacionPanosAviso + 1e-9) {
      chequeos.push(chequeo(
        `regularidad-panos-${dir}`,
        `Paños en ${dir}`,
        'warn',
        `La relación entre el paño mayor y el menor en ${dir} es ${relacion.toFixed(2)}:1. Revisa la torsión.`,
        'RNE E.030',
      ));
    }
  }

  // ── Densidad de muros (E.070 Art. 19.2b) ─────────────────────────────────
  // E.070 no trae una tabla de densidades: la provisión es la fórmula
  // ΣL·t/Ap ≥ Z·U·S·N/56. La Tabla 2 de E.070 es sobre la unidad de albañilería.
  if (datos.sistema === 'confinada') {
    const densidad = calcularDensidadMuros(datos, planta.area, parcial.muros);
    const sinMuros = densidad.xPct <= 0 || densidad.yPct <= 0;
    const estado: EstadoChequeo = sinMuros || densidad.minimaPct <= 0
      ? 'bad'
      : densidad.cumple
        ? 'ok'
        : densidad.cerca
          ? 'warn'
          : 'bad';

    chequeos.push(chequeo(
      'densidad-muros',
      'Densidad de muros',
      estado,
      `X: ${densidad.xPct.toFixed(2)}% · Y: ${densidad.yPct.toFixed(2)}% · mínimo ${densidad.minimaPct.toFixed(2)}% `
        + `(Z=${densidad.z.toFixed(2)} × U=${densidad.u.toFixed(2)} × S=${densidad.s.toFixed(2)} × N=${datos.pisos} / ${MURO.densidadMinimaDenominador}). `
        + `Perfil ${densidad.perfil} asumido desde suelo "${datos.suelo}"${densidad.manual ? ' (manual: S3 conservador)' : ''}; solo muros con L neta ≥ ${MURO.longitudMinimaPortante.toFixed(1)} m. `
        + `X: ${densidad.longitudNetaX.toFixed(2)} m netos en ${densidad.tramosX} tramos (${densidad.tramosUtilesX} útiles, ${densidad.longitudUtilX.toFixed(2)} m útiles, vanos descontados ${densidad.vanosX.toFixed(2)} m); `
        + `Y: ${densidad.longitudNetaY.toFixed(2)} m netos en ${densidad.tramosY} tramos (${densidad.tramosUtilesY} útiles, ${densidad.longitudUtilY.toFixed(2)} m útiles, vanos descontados ${densidad.vanosY.toFixed(2)} m). `
        + (sinMuros
          ? 'Falta densidad en una dirección: requiere ingeniero.'
          : densidad.cumple
            ? 'Cumple E.070 19.2b.'
            : densidad.cerca
              ? 'Cerca del mínimo: revisa con ingeniero.'
              : 'No cumple el mínimo: requiere ingeniero.'),
      'RNE E.070 Art. 19.2b / E.030',
    ));
  }

  // ── Balance de cargas de losa ─────────────────────────────────────────────
  // Cada paño debe repartir toda su carga entre las vigas que lo soportan.
  // Si no cuadra, hay un error de geometría o de tributarias.
  const azoteaTransitable = datos.azoteaTransitable === true;
  for (const nivel of niveles) {
    let calculadaMuerta = 0;
    let calculadaViva = 0;
    for (const pano of planta.panos) {
      const losa = parcial.losas.find(l => l.panoId === pano.id);
      if (!losa) continue;
      const q = cargaLosa(losa.espesor, nivel.tipo, azoteaTransitable);
      calculadaMuerta += pano.anchoX * pano.anchoY * q.muerta;
      calculadaViva += pano.anchoX * pano.anchoY * q.viva;
    }

    let asignadaMuerta = 0;
    let asignadaViva = 0;
    for (const viga of parcial.vigas) {
      const carga = viga.cargas.find(c => c.nivelId === nivel.id);
      if (!carga) continue;
      asignadaMuerta += carga.losaMuerta * viga.luz;
      asignadaViva += carga.losaViva * viga.luz;
    }

    const difMuerta = porcentajeDiferencia(calculadaMuerta, asignadaMuerta);
    const difViva = porcentajeDiferencia(calculadaViva, asignadaViva);
    const cuadra = difMuerta <= 0.01 && difViva <= 0.01;

    chequeos.push(chequeo(
      `balance-${nivel.id}`,
      `Balance de losa ${nivel.id}`,
      cuadra ? 'ok' : 'bad',
      cuadra
        ? `Losa calculada ${(calculadaMuerta + calculadaViva).toFixed(0)} kg = asignada a vigas ${(asignadaMuerta + asignadaViva).toFixed(0)} kg.`
        : `No cuadra la losa: calculada ${calculadaMuerta.toFixed(0)} kg vs asignada ${asignadaMuerta.toFixed(0)} kg (muerta), ${calculadaViva.toFixed(0)} vs ${asignadaViva.toFixed(0)} kg (viva).`,
      'Control interno del motor',
    ));
  }

  // ── Balance del incremento de escalera ────────────────────────────────────
  // La escalera se suma como incremento sobre la losa del primer paño; este
  // chequeo comprueba que el total incremental cuadre con lo asignado a vigas.
  if (parcial.escalera) {
    const escalera = parcial.escalera;
    const losaEscalera = parcial.losas.find(l => l.panoId === escalera.panoId);
    if (losaEscalera && planta.panos.some(p => p.id === escalera.panoId)) {
      for (const nivel of niveles) {
        const incremento = cargaEscaleraIncremental(
          losaEscalera.espesor,
          nivel.tipo,
          escalera,
          azoteaTransitable,
        );
        let asignadaMuerta = 0;
        let asignadaViva = 0;
        for (const viga of parcial.vigas) {
          const carga = viga.cargas.find(c => c.nivelId === nivel.id);
          if (!carga) continue;
          asignadaMuerta += (carga.escaleraMuerta ?? 0) * viga.luz;
          asignadaViva += (carga.escaleraViva ?? 0) * viga.luz;
        }
        const cuadra = porcentajeDiferencia(incremento.totalMuerta, asignadaMuerta) <= 0.01
          && porcentajeDiferencia(incremento.totalViva, asignadaViva) <= 0.01;
        chequeos.push(chequeo(
          `balance-escalera-${nivel.id}`,
          `Balance de escalera ${nivel.id}`,
          cuadra ? 'ok' : 'bad',
          cuadra
            ? `Incremento por escalera ${(incremento.totalMuerta + incremento.totalViva).toFixed(0)} kg = asignado a vigas del paño ${(asignadaMuerta + asignadaViva).toFixed(0)} kg; la losa base ya se contó en balance-${nivel.id}.`
            : `No cuadra la escalera: calculada ${incremento.totalMuerta.toFixed(0)} kg vs asignada ${asignadaMuerta.toFixed(0)} kg (muerta), ${incremento.totalViva.toFixed(0)} vs ${asignadaViva.toFixed(0)} kg (viva).`,
          'Control interno del motor',
        ));
      }
    }
  }

  // ── Escalera ───────────────────────────────────────────────────────────────
  if (parcial.escalera) {
    const e = parcial.escalera;
    const problemas: string[] = [];
    if (e.huella < ESCALERA.huellaMinima - 1e-9) {
      problemas.push(`huella ${e.huella} cm < ${ESCALERA.huellaMinima} cm`);
    }
    if (e.contrahuella > ESCALERA.contrahuellaMaxima + 1e-9) {
      problemas.push(`contrahuella ${e.contrahuella.toFixed(1)} cm > ${ESCALERA.contrahuellaMaxima} cm`);
    }
    if (e.blondel < ESCALERA.blondelMinimo - 1e-9 || e.blondel > ESCALERA.blondelMaximo + 1e-9) {
      problemas.push(`Blondel ${e.blondel.toFixed(1)} cm fuera de ${ESCALERA.blondelMinimo}–${ESCALERA.blondelMaximo} cm`);
    }
    if (e.altura > ESCALERA.alturaMaximaTramo + 1e-9) {
      problemas.push(`altura ${e.altura.toFixed(2)} m > ${ESCALERA.alturaMaximaTramo} m en un tramo`);
    }

    chequeos.push(chequeo(
      'escalera',
      'Escalera',
      problemas.length > 0 ? 'bad' : 'ok',
      problemas.length > 0
        ? problemas.join('; ')
        : `${e.contrahuellas} contrahuellas de ${e.contrahuella.toFixed(1)} cm y ${e.huellas} huellas de ${e.huella} cm; Blondel ${e.blondel.toFixed(1)} cm.`,
      'RNE A.010 / A.020',
    ));

    const disponible = modelo.elementos.escalera?.largo ?? 0;
    if (disponible > 0 && e.desarrollo > disponible + 1e-9) {
      chequeos.push(chequeo(
        'escalera-espacio',
        'Espacio de escalera',
        'warn',
        `El desarrollo de ${e.desarrollo.toFixed(2)} m no cabe en un tramo de ${disponible.toFixed(2)} m. Usa dos tramos con descanso.`,
        'RNE A.020',
      ));
    }
  }

  return chequeos;
}
