/**
 * Predimensionado del sistema completo, en orden topológico:
 *
 *   losa → viga → columna / muro → cimiento
 *
 * El modelo es la fuente de verdad: cada paso lee la geometría y las cargas
 * del paso anterior. La losa decide qué vigas cargan; las vigas deciden el
 * área tributaria de columnas y muros; y la carga acumulada decide el cimiento.
 */

import {
  CARGA,
  CIMIENTO,
  COLUMNA,
  ESCALERA,
  LOSA,
  MURO,
  VERSION_REGLAS,
  VIGA,
} from '../reglas/reglas';
import {
  cargaLosa,
  pesoMuro,
  pesoViga,
  presionAdmisible,
  redondearArriba,
} from './cargas';
import { calcularDensidadMuros } from './densidad';
import { verificarModelo } from './verificar';
import type {
  CargaVigaNivel,
  CimientoPredimensionado,
  ColumnaGeometria,
  ColumnaPredimensionada,
  DatosCasa,
  EscaleraPredimensionada,
  LosaPredimensionada,
  ModeloEstructural,
  MuroPredimensionado,
  PanoEstructural,
  ResultadoModelo,
  ResumenCargas,
  ResumenNivel,
  VigaGeometria,
  VigaPredimensionada,
} from './tipos';

interface SeccionViga {
  b: number;
  h: number;
  regla: string;
}

interface Reaccion {
  muerta: number; // kg
  viva: number;   // kg
}

interface SeccionColumna {
  b: number;
  h: number;
  nVar: number;
  dVar: string;
  dEst: string;
  regla: string;
}

export function predimensionarModelo(modelo: ModeloEstructural): ResultadoModelo {
  const { datos, planta, niveles, elementos } = modelo;
  const pa = presionAdmisible(datos);

  // 1. Losa: el espesor depende de la luz corta del paño, no de la carga.
  const losas: LosaPredimensionada[] = planta.panos.map(pano => {
    const fila = LOSA.espesores.find(f => pano.luzCorta <= f.luzMax + 1e-9);
    const espesor = fila?.esp ?? LOSA.espesorMaximo;
    return {
      panoId: pano.id,
      espesor,
      direccionViguetas: pano.direccionViguetas,
      luz: pano.luzCorta,
      ancho: pano.luzLarga,
      regla: `Losa aligerada unidireccional: viguetas en ${pano.direccionViguetas.toUpperCase()} (luz corta ${pano.luzCorta.toFixed(2)} m); espesor ${espesor} cm por tabla h ≈ L/25, mínimo ${LOSA.espesorMinimo} cm (RNE E.060).`,
    };
  });

  const espesorPorPano = new Map(losas.map(l => [l.panoId, l.espesor]));

  // 2. Viga: la sección depende de la luz. Se unifica por línea de eje para
  //    que no queden vigas de distinto peralte en la misma línea.
  const seccionPorViga = new Map<string, SeccionViga>();
  for (const viga of elementos.vigas) {
    seccionPorViga.set(viga.id, dimensionarViga(datos, viga));
  }
  unificarSeccionesVigas(elementos.vigas, seccionPorViga);

  // 3. Cargas por viga y reacciones en columnas, nivel por nivel.
  const panoPorIndice = new Map(planta.panos.map(p => [`${p.ix}-${p.iy}`, p]));
  const cargasPorViga = new Map<string, CargaVigaNivel[]>();
  const reacciones = new Map<string, Reaccion>();
  for (const columna of elementos.columnas) {
    reacciones.set(columna.id, { muerta: 0, viva: 0 });
  }

  const resumenNiveles: ResumenNivel[] = [];

  for (const nivel of niveles) {
    const cargasPano = new Map<string, ReturnType<typeof cargaLosa>>();
    let losaMuertaNivel = 0;
    let losaVivaNivel = 0;

    for (const pano of planta.panos) {
      const espesor = espesorPorPano.get(pano.id) ?? LOSA.espesorMaximo;
      const q = cargaLosa(espesor, nivel.tipo);
      cargasPano.set(pano.id, q);
      losaMuertaNivel += pano.anchoX * pano.anchoY * q.muerta;
      losaVivaNivel += pano.anchoX * pano.anchoY * q.viva;
    }

    resumenNiveles.push({
      nivelId: nivel.id,
      tipo: nivel.tipo,
      area: planta.area,
      losaMuerta: losaMuertaNivel,
      losaViva: losaVivaNivel,
      losaServicio: losaMuertaNivel + losaVivaNivel,
    });

    for (const viga of elementos.vigas) {
      const seccion = seccionPorViga.get(viga.id)!;
      const losa = contribucionLosa(viga, panoPorIndice, cargasPano);
      const pesoPropio = pesoViga(seccion.b, seccion.h);
      const alturaMuro = Math.max(0.5, datos.alturaPiso - seccion.h / 100);
      const esPerimetro = viga.dir === 'x'
        ? viga.ejeFijo === 0 || viga.ejeFijo === datos.nPanosY
        : viga.ejeFijo === 0 || viga.ejeFijo === datos.nPanosX;

      // En pórticos el tabique de fachada se apoya en la viga. En confinada
      // el muro baja directo al cimiento corrido y no carga la solera.
      const muro = datos.sistema === 'porticos' && nivel.tipo === 'piso' && esPerimetro
        ? pesoMuro(MURO.espesorSoga, alturaMuro)
        : 0;

      const muerta = losa.muerta + pesoPropio + muro;
      const viva = losa.viva;
      const servicio = muerta + viva;
      const ultima = CARGA.mayoracionMuerta * muerta + CARGA.mayoracionViva * viva;

      const carga: CargaVigaNivel = {
        nivelId: nivel.id,
        tipo: nivel.tipo,
        bTributaria: losa.bTributaria,
        losaMuerta: losa.muerta,
        losaViva: losa.viva,
        pesoPropio,
        muro,
        muerta,
        viva,
        servicio,
        ultima,
      };

      const lista = cargasPorViga.get(viga.id) ?? [];
      lista.push(carga);
      cargasPorViga.set(viga.id, lista);

      const reaccionMuerta = (muerta * viga.luz) / 2;
      const reaccionViva = (viva * viga.luz) / 2;
      for (const columnaId of columnasDeViga(viga)) {
        const reaccion = reacciones.get(columnaId);
        if (!reaccion) continue;
        reaccion.muerta += reaccionMuerta;
        reaccion.viva += reaccionViva;
      }
    }
  }

  const vigas: VigaPredimensionada[] = elementos.vigas.map(viga => {
    const seccion = seccionPorViga.get(viga.id)!;
    const cargas = cargasPorViga.get(viga.id) ?? [];
    const gobierno = cargas.reduce(
      (mejor, actual) => (actual.servicio > mejor.servicio ? actual : mejor),
      cargas[0]!,
    );

    return {
      vigaId: viga.id,
      dir: viga.dir,
      b: seccion.b,
      h: seccion.h,
      luz: viga.luz,
      bTributaria: viga.bTributaria,
      cargas,
      cargaGobierno: gobierno,
      regla: seccion.regla,
    };
  });

  // 4. Columnas y muros.
  const { columnas, iteraciones } = dimensionarColumnas(modelo, reacciones);
  const muros = dimensionarMuros(modelo, seccionPorViga, cargasPorViga);

  // 5. Cimentación.
  const cimientos = dimensionarCimientos(modelo, muros, columnas, pa);

  // 6. Escalera.
  const escalera = dimensionarEscalera(modelo);

  // 7. Resumen y chequeos.
  const cargas = resumenCargas(modelo, resumenNiveles, vigas, muros, columnas);
  const chequeos = verificarModelo(modelo, {
    losas,
    vigas,
    columnas,
    muros,
    cimientos,
    escalera,
  });

  const requiereIngeniero = chequeos.some(c => c.estado === 'bad');
  const motivos = [...new Set(
    chequeos.filter(c => c.estado === 'bad').map(c => c.detalle),
  )];

  return {
    losas,
    vigas,
    columnas,
    muros,
    cimientos,
    escalera,
    chequeos,
    cargas,
    iteraciones,
    requiereIngeniero,
    motivos,
    reglasVersion: VERSION_REGLAS,
  };
}

// ─── Losas ───────────────────────────────────────────────────────────────────

// ─── Vigas ───────────────────────────────────────────────────────────────────

function dimensionarViga(datos: DatosCasa, viga: VigaGeometria): SeccionViga {
  if (datos.sistema === 'confinada') {
    const b = VIGA.bConfinada;
    const h = Math.max(
      VIGA.hMinimaConfinada,
      redondearArriba((viga.luz * 100) / VIGA.divisorDeflexionConfinada, VIGA.redondeo),
    );
    return {
      b,
      h,
      regla: `Solera de confinamiento: b = ${b} cm; h = ${h} cm ≥ L/${VIGA.divisorDeflexionConfinada} (${((viga.luz * 100) / VIGA.divisorDeflexionConfinada).toFixed(1)} cm) y mínimo ${VIGA.hMinimaConfinada} cm (RNE E.070/E.060).`,
    };
  }

  const b = VIGA.bPorticos;
  const h = Math.max(
    VIGA.hMinimaPorticos,
    redondearArriba((viga.luz * 100) / VIGA.divisorDeflexionPorticos, VIGA.redondeo),
  );
  return {
    b,
    h,
    regla: `Viga de pórtico: b = ${b} cm; h = ${h} cm ≥ L/${VIGA.divisorDeflexionPorticos} y mínimo ${VIGA.hMinimaPorticos} cm. La sección final requiere análisis estructural (RNE E.060).`,
  };
}

function unificarSeccionesVigas(
  vigas: VigaGeometria[],
  secciones: Map<string, SeccionViga>,
): void {
  const grupos = new Map<string, SeccionViga>();

  for (const viga of vigas) {
    const seccion = secciones.get(viga.id)!;
    const clave = `${viga.dir}-${viga.ejeFijo}`;
    const actual = grupos.get(clave);
    if (!actual || seccion.h > actual.h) grupos.set(clave, seccion);
  }

  for (const viga of vigas) {
    const grupo = grupos.get(`${viga.dir}-${viga.ejeFijo}`)!;
    secciones.set(viga.id, grupo);
  }
}

/**
 * Carga de losa que baja a una viga. Una losa aligerada solo apoya en las
 * vigas perpendiculares a las viguetas; las paralelas reciben cero.
 */
function contribucionLosa(
  viga: VigaGeometria,
  panoPorIndice: Map<string, PanoEstructural>,
  cargasPano: Map<string, ReturnType<typeof cargaLosa>>,
): { muerta: number; viva: number; bTributaria: number } {
  let muerta = 0;
  let viva = 0;
  let bTributaria = 0;

  const sumar = (pano: PanoEstructural | undefined, medio: number): void => {
    if (!pano) return;
    const q = cargasPano.get(pano.id);
    if (!q) return;
    muerta += q.muerta * medio;
    viva += q.viva * medio;
    bTributaria += medio;
  };

  if (viga.dir === 'x') {
    const arriba = panoPorIndice.get(`${viga.desde}-${viga.ejeFijo - 1}`);
    const abajo = panoPorIndice.get(`${viga.desde}-${viga.ejeFijo}`);
    if (arriba && arriba.direccionViguetas === 'y') sumar(arriba, arriba.anchoY / 2);
    if (abajo && abajo.direccionViguetas === 'y') sumar(abajo, abajo.anchoY / 2);
  } else {
    const izquierda = panoPorIndice.get(`${viga.ejeFijo - 1}-${viga.desde}`);
    const derecha = panoPorIndice.get(`${viga.ejeFijo}-${viga.desde}`);
    if (izquierda && izquierda.direccionViguetas === 'x') sumar(izquierda, izquierda.anchoX / 2);
    if (derecha && derecha.direccionViguetas === 'x') sumar(derecha, derecha.anchoX / 2);
  }

  return { muerta, viva, bTributaria };
}

function columnasDeViga(viga: VigaGeometria): [string, string] {
  if (viga.dir === 'x') {
    return [
      `C-${viga.desde + 1}-${viga.ejeFijo + 1}`,
      `C-${viga.hasta + 1}-${viga.ejeFijo + 1}`,
    ];
  }
  return [
    `C-${viga.ejeFijo + 1}-${viga.desde + 1}`,
    `C-${viga.ejeFijo + 1}-${viga.hasta + 1}`,
  ];
}

// ─── Columnas ────────────────────────────────────────────────────────────────

function dimensionarColumnas(
  modelo: ModeloEstructural,
  reacciones: Map<string, Reaccion>,
): { columnas: ColumnaPredimensionada[]; iteraciones: number } {
  const { datos, elementos } = modelo;
  const maxLuz = Math.max(...modelo.planta.panos.map(p => Math.max(p.anchoX, p.anchoY)));

  if (datos.sistema === 'confinada') {
    const seccion = seccionColumnaConfinada(datos, maxLuz);
    const columnas = elementos.columnas.map(columna =>
      cargarColumna(columna, seccion, reacciones.get(columna.id) ?? { muerta: 0, viva: 0 }, datos),
    );
    return { columnas, iteraciones: 1 };
  }

  let previas = new Map(
    elementos.columnas.map(columna => [
      columna.id,
      { b: COLUMNA.ladoMinimoPorticos, h: COLUMNA.ladoMinimoPorticos },
    ]),
  );
  let columnas: ColumnaPredimensionada[] = [];
  let iteraciones = 1;

  for (let i = 1; i <= 3; i++) {
    iteraciones = i;
    const nuevas = elementos.columnas.map(columna =>
      cargarColumna(
        columna,
        seccionColumnaPorticos(datos, reacciones.get(columna.id) ?? { muerta: 0, viva: 0 }, previas.get(columna.id)!),
        reacciones.get(columna.id) ?? { muerta: 0, viva: 0 },
        datos,
      ),
    );

    const firmaNueva = nuevas.map(c => `${c.columnaId}:${c.b}x${c.h}`).join('|');
    const firmaVieja = columnas.map(c => `${c.columnaId}:${c.b}x${c.h}`).join('|');
    columnas = nuevas;

    if (firmaNueva === firmaVieja) break;
    previas = new Map(nuevas.map(c => [c.columnaId, { b: c.b, h: c.h }]));
  }

  // Recalcular la carga con la sección final para que el peso propio coincida.
  columnas = columnas.map(columna => {
    const geometria = elementos.columnas.find(c => c.id === columna.columnaId)!;
    return cargarColumna(
      geometria,
      {
        b: columna.b,
        h: columna.h,
        nVar: columna.nVar,
        dVar: columna.dVar,
        dEst: columna.dEst,
        regla: columna.regla,
      },
      reacciones.get(columna.columnaId) ?? { muerta: 0, viva: 0 },
      datos,
    );
  });

  return { columnas, iteraciones };
}

function seccionColumnaConfinada(datos: DatosCasa, maxLuz: number): SeccionColumna {
  const b = COLUMNA.bMinimaConfinada;
  const esCasoBase = datos.pisos === 1 || maxLuz <= 4;
  const h = esCasoBase ? COLUMNA.hMinimaConfinada : COLUMNA.hConfinadaLuzMayor;
  const nVar = esCasoBase ? COLUMNA.nVarMinima : COLUMNA.nVarConfinada2PisosLuzMayor;
  const dVar = datos.pisos === 1
    ? COLUMNA.dVarConfinada1Piso
    : maxLuz <= 4
      ? COLUMNA.dVarConfinada2Pisos
      : COLUMNA.dVarConfinada2PisosLuzMayor;

  const avisoLuz = maxLuz > VIGA.luzMaximaConfinada
    ? ' La luz supera la envolvente de 5 m: la medida es referencial y requiere ingeniero.'
    : '';

  return {
    b,
    h,
    nVar,
    dVar,
    dEst: COLUMNA.dEstribo,
    regla: `Columna de confinamiento ${b}×${h} cm, ${nVar} varillas de ${dVar}" (RNE E.070).${avisoLuz}`,
  };
}

function seccionColumnaPorticos(
  datos: DatosCasa,
  reaccion: Reaccion,
  previa: { b: number; h: number },
): SeccionColumna {
  const pesoPropio = pesoViga(previa.b, previa.h) * datos.alturaPiso * datos.pisos;
  const muerta = reaccion.muerta + pesoPropio;
  const viva = reaccion.viva;
  const pu = CARGA.mayoracionMuerta * muerta + CARGA.mayoracionViva * viva;
  const agRequerida = pu / (COLUMNA.factorFc * datos.fc);
  const lado = Math.min(
    COLUMNA.ladoMaximo,
    Math.max(
      COLUMNA.ladoMinimoPorticos,
      redondearArriba(Math.sqrt(Math.max(agRequerida, 0)), COLUMNA.redondeo),
    ),
  );

  return {
    b: lado,
    h: lado,
    nVar: COLUMNA.nVarPorticos,
    dVar: COLUMNA.dVarPorticos,
    dEst: COLUMNA.dEstribo,
    regla: `Columna de pórtico ${lado}×${lado} cm: Ag ≥ Pu/(0.25 f'c) = ${agRequerida.toFixed(0)} cm²; mínimo ${COLUMNA.ladoMinimoPorticos} cm. Requiere análisis estructural (RNE E.060).`,
  };
}

function cargarColumna(
  columna: ColumnaGeometria,
  seccion: SeccionColumna,
  reaccion: Reaccion,
  datos: DatosCasa,
): ColumnaPredimensionada {
  const pesoPropio = pesoViga(seccion.b, seccion.h) * datos.alturaPiso * datos.pisos;
  const muerta = reaccion.muerta + pesoPropio;
  const viva = reaccion.viva;

  return {
    columnaId: columna.id,
    posicion: columna.posicion,
    areaTributaria: columna.areaTributaria,
    b: seccion.b,
    h: seccion.h,
    nVar: seccion.nVar,
    dVar: seccion.dVar,
    dEst: seccion.dEst,
    cargaMuerta: muerta / 1000,
    cargaViva: viva / 1000,
    cargaServicio: (muerta + viva) / 1000,
    cargaUltima: (CARGA.mayoracionMuerta * muerta + CARGA.mayoracionViva * viva) / 1000,
    regla: seccion.regla,
  };
}

// ─── Muros ───────────────────────────────────────────────────────────────────

function dimensionarMuros(
  modelo: ModeloEstructural,
  seccionPorViga: Map<string, SeccionViga>,
  cargasPorViga: Map<string, CargaVigaNivel[]>,
): MuroPredimensionado[] {
  const { datos, niveles, elementos } = modelo;

  return elementos.muros.map(muro => {
    const seccion = seccionPorViga.get(muro.vigaId)!;
    const altura = Math.max(0.5, datos.alturaPiso - seccion.h / 100);
    const esbeltez = altura / muro.espesor;
    const cargasViga = cargasPorViga.get(muro.vigaId) ?? [];

    let cargaKg = 0;
    for (const nivel of niveles) {
      const carga = cargasViga.find(c => c.nivelId === nivel.id);
      if (!carga) continue;
      cargaKg += carga.losaMuerta + carga.losaViva + carga.pesoPropio
        + pesoMuro(muro.espesor, altura);
    }

    return {
      muroId: muro.id,
      vigaId: muro.vigaId,
      dir: muro.dir,
      longitud: muro.longitud,
      espesor: muro.espesor,
      altura,
      esbeltez,
      cargaServicio: cargaKg / 1000,
      regla: `Muro de soga de ${(muro.espesor * 100).toFixed(0)} cm; H/e = ${altura.toFixed(2)}/${muro.espesor.toFixed(2)} = ${esbeltez.toFixed(1)}; límite ${MURO.esbeltezMaxima} (RNE E.070). La carga al cimiento suma losa, solera y muro de todos los niveles.`,
    };
  });
}

// ─── Cimentación ─────────────────────────────────────────────────────────────

function dimensionarCimientos(
  modelo: ModeloEstructural,
  muros: MuroPredimensionado[],
  columnas: ColumnaPredimensionada[],
  pa: number,
): CimientoPredimensionado[] {
  return modelo.elementos.cimientos.map(cimiento => {
    if (cimiento.tipo === 'corrido') {
      const muro = muros.find(m => m.muroId === cimiento.refId);
      const carga = muro?.cargaServicio ?? 0;
      const anchoCalculado = pa > 0 ? carga / (pa * 10) : 0;
      const ancho = Math.min(
        CIMIENTO.anchoMaximoCorrido,
        Math.max(
          CIMIENTO.anchoMinimoCorrido,
          redondearArriba(anchoCalculado, CIMIENTO.redondeo),
        ),
      );

      return {
        cimientoId: cimiento.id,
        tipo: 'corrido',
        refId: cimiento.refId,
        ancho,
        largo: cimiento.longitud,
        carga,
        pa,
        regla: `Cimiento corrido: B = ${carga.toFixed(2)} t/m ÷ (${pa.toFixed(2)} kg/cm² × 10) = ${(carga / Math.max(pa * 10, 1e-9)).toFixed(2)} m; se adopta ${ancho.toFixed(2)} m (mín. ${CIMIENTO.anchoMinimoCorrido} m, zanja ≥ ${CIMIENTO.profundidadMinima} m, sobrecimiento ${CIMIENTO.sobrecimiento} m).`,
      };
    }

    const columna = columnas.find(c => c.columnaId === cimiento.refId);
    const carga = columna?.cargaServicio ?? 0;
    const areaRequerida = pa > 0 ? (carga * CARGA.mayoracionZapata) / (pa * 10) : 0;
    const ladoPorCarga = redondearArriba(Math.sqrt(Math.max(areaRequerida, 0)), CIMIENTO.redondeo);
    const ladoPorColumna = redondearArriba(
      Math.max(columna?.b ?? 25, columna?.h ?? 25) / 100 + 0.3,
      CIMIENTO.redondeo,
    );
    const lado = Math.min(
      CIMIENTO.zapataLadoMaximo,
      Math.max(CIMIENTO.zapataLadoMinimo, ladoPorCarga, ladoPorColumna),
    );

    return {
      cimientoId: cimiento.id,
      tipo: 'zapata',
      refId: cimiento.refId,
      ancho: lado,
      carga,
      pa,
      regla: `Zapata aislada: P = ${carga.toFixed(2)} t × ${CARGA.mayoracionZapata} = ${(carga * CARGA.mayoracionZapata).toFixed(2)} t; B = √(P/q_adm) = ${Math.sqrt(Math.max(areaRequerida, 0)).toFixed(2)} m; se adopta ${lado.toFixed(2)} m (mín. ${CIMIENTO.zapataLadoMinimo} m).`,
    };
  });
}

// ─── Escalera ────────────────────────────────────────────────────────────────

function dimensionarEscalera(modelo: ModeloEstructural): EscaleraPredimensionada | undefined {
  const geometria = modelo.elementos.escalera;
  if (!geometria) return undefined;

  const altura = modelo.datos.alturaPiso;
  const contrahuellas = Math.max(3, Math.ceil((altura * 100) / ESCALERA.contrahuellaMaxima));
  const contrahuella = (altura * 100) / contrahuellas;
  const huellas = contrahuellas - 1;
  const huella = ESCALERA.huellaRecomendada;
  const desarrollo = (huellas * huella) / 100;
  const lanzamiento = ESCALERA.lanzaPorDefecto;
  const blondel = 2 * contrahuella + huella;

  return {
    panoId: geometria.panoId,
    altura,
    ancho: geometria.ancho,
    huella,
    contrahuella,
    huellas,
    contrahuellas,
    desarrollo,
    lanzamiento,
    blondel,
    regla: `Escalera de ${contrahuellas} contrahuellas de ${contrahuella.toFixed(1)} cm y ${huellas} huellas de ${huella} cm; Blondel ${blondel.toFixed(1)} cm; losa de ${lanzamiento} cm (RNE A.010/A.020).`,
  };
}

// ─── Resumen de cargas ───────────────────────────────────────────────────────

function resumenCargas(
  modelo: ModeloEstructural,
  niveles: ResumenNivel[],
  vigas: VigaPredimensionada[],
  muros: MuroPredimensionado[],
  columnas: ColumnaPredimensionada[],
): ResumenCargas {
  const { datos, planta } = modelo;

  const cargaLosaMuerta = niveles.reduce((s, n) => s + n.losaMuerta, 0);
  const cargaLosaViva = niveles.reduce((s, n) => s + n.losaViva, 0);

  const cargaVigas = vigas.reduce(
    (s, v) => s + v.cargas.reduce((si, c) => si + c.pesoPropio * v.luz, 0),
    0,
  );
  const cargaMuros = muros.reduce(
    (s, m) => s + pesoMuro(m.espesor, m.altura) * m.longitud * modelo.niveles.length,
    0,
  );
  const cargaColumnas = columnas.reduce(
    (s, c) => s + pesoViga(c.b, c.h) * datos.alturaPiso * datos.pisos,
    0,
  );

  const cargaServicioTotal = cargaLosaMuerta + cargaLosaViva + cargaVigas + cargaMuros + cargaColumnas;
  const cargaUltimaTotal = CARGA.mayoracionMuerta * (cargaLosaMuerta + cargaVigas + cargaMuros + cargaColumnas)
    + CARGA.mayoracionViva * cargaLosaViva;

  const densidad = calcularDensidadMuros(datos, planta.area, muros);

  return {
    areaPlanta: planta.area,
    areaConstruida: planta.area * datos.pisos,
    niveles,
    cargaLosaMuerta,
    cargaLosaViva,
    cargaVigas,
    cargaMuros,
    cargaColumnas,
    cargaServicioTotal,
    cargaUltimaTotal,
    densidadMurosX: densidad.xPct,
    densidadMurosY: densidad.yPct,
    densidadMurosMinimaPct: densidad.minimaPct,
  };
}
