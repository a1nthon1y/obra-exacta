/**
 * Metrado de materiales derivado del modelo estructural.
 *
 * No hay medidas nuevas aquí: se toman las luces, secciones y cargas que ya
 * calculó `predimensionarModelo` y se convierten en las mismas partidas que
 * usan las calculadoras. La suma se hace antes de redondear, igual que en
 * `Mi obra`.
 *
 * El resultado es orientativo. Si el modelo pide ingeniero, el metrado sigue
 * sirviendo para estimar, pero no para comprar como si el diseño estuviera
 * aprobado.
 */

import {
  calcCimientos,
  calcColumnas,
  calcEscalera,
  calcLosa,
  calcMuros,
  calcVigas,
  calcZapata,
} from '../calc';
import type {
  MaterialResultado,
  ParamsLosa,
  ParamsMuros,
  ResultadoCalculo,
  Resultado,
} from '../types';
import { CIMIENTO, MURO } from '../reglas/reglas';
import type { ModeloEstructural, ResultadoModelo } from './tipos';

/** Lo que el metrado no puede deducir del modelo y debe declarar. */
export const SUPUESTOS_METRADO = [
  'Cimentación corrida: zanja de 0.80 m, cimiento ciclópeo de 0.50 m, sobrecimiento visible de 0.30 m y espesor de 0.13 m. La profundidad y el ancho reales los define el estudio de suelos (RNE E.050).',
  `Muros: King Kong 18 huecos en soga, mortero 1:5. Los vanos declarados en el modelo descuentan albañilería con una altura asumida de ${MURO.altoVanoAsumido} m; los dinteles no se diseñan ni se metran.`,
  'Losas: viguetas en la dirección corta del paño, ladrillo de techo y malla de temperatura. El espesor sale del modelo.',
  'Vigas y columnas: acero con armado típico (3 Ø 1/2" inferior en vigas y el armado de la columna del modelo). El plano estructural manda.',
  'La escalera se mide una vez por tramo entre pisos y su peso incremental ya se incluye en el balance global de cargas del modelo; no se suma dos veces en losas.',
  'No incluye acabados, instalaciones sanitarias o eléctricas, movimiento de tierras adicional ni muros de cerco.',
] as const;

export interface PartidaMetrado {
  id: string;
  titulo: string;
  detalle: string;
  resultado: ResultadoCalculo;
}

export interface MetradoModelo {
  partidas: PartidaMetrado[];
  supuestos: string[];
  avisos: string[];
  errores: string[];
  reglasVersion: string;
  requiereIngeniero: boolean;
}

const AVISOS_GENERALES = [
  'Metrado orientativo: las cantidades salen del modelo, pero el diseño estructural debe validarlo un ingeniero colegiado antes de construir.',
  'El acero se estima con armado típico y se compra por varillas de 9 m. No reemplaza el plano de estructuras ni el detalle de acero.',
];

export function metrarModelo(
  modelo: ModeloEstructural,
  resultado: ResultadoModelo,
): MetradoModelo {
  const { datos, planta, niveles } = modelo;
  const nivelesRepetidos = Math.max(1, niveles.length);
  const errores: string[] = [];
  const partidas: PartidaMetrado[] = [];

  const panosPorId = new Map(planta.panos.map(pano => [pano.id, pano]));

  // 1. Losas: cada paño se repite en todos los niveles.
  const resultadosLosa: ResultadoCalculo[] = [];
  for (const losa of resultado.losas) {
    const pano = panosPorId.get(losa.panoId);
    if (!pano) continue;

    const largo = losa.direccionViguetas === 'x' ? pano.anchoX : pano.anchoY;
    const ancho = losa.direccionViguetas === 'x' ? pano.anchoY : pano.anchoX;
    const r = ejecutar(
      `Losa ${losa.panoId}`,
      calcLosa({
        largo,
        ancho,
        espesor: losa.espesor as ParamsLosa['espesor'],
        fc: datos.fc,
        nInf: 2,
        dInf: '1/2',
        nBast: 1,
        dBast: '3/8',
      }),
      errores,
    );
    if (r) resultadosLosa.push(escalarResultado(r, nivelesRepetidos));
  }
  agregarPartida(partidas, {
    id: 'losas',
    titulo: 'Losas aligeradas',
    detalle: `${resultado.losas.length} paño(s) × ${nivelesRepetidos} nivel(es), espesor ${unico(resultado.losas.map(l => `${l.espesor} cm`))}`,
    resultados: resultadosLosa,
    niveles: nivelesRepetidos,
  });

  // 2. Vigas: una por eje en cada nivel. Se descuenta el espesor de losa.
  const espesorLosa = Math.max(0, ...resultado.losas.map(l => l.espesor));
  const resultadosViga: ResultadoCalculo[] = [];
  for (const viga of resultado.vigas) {
    const r = ejecutar(
      `Viga ${viga.vigaId}`,
      calcVigas({
        b: viga.b,
        h: viga.h,
        luz: viga.luz,
        cant: 1,
        nSup: 2,
        dSup: '1/2',
        nInf: 3,
        dInf: '1/2',
        dEst: '3/8',
        rec: 4,
        fc: datos.fc,
        sis: datos.sistema,
        tipoViga: viga.tipo,
        espesorLosa,
      }),
      errores,
    );
    if (r) resultadosViga.push(escalarResultado(r, nivelesRepetidos));
  }
  agregarPartida(partidas, {
    id: 'vigas',
    titulo: 'Vigas y soleras',
    detalle: `${resultado.vigas.length} viga(s) por nivel × ${nivelesRepetidos} nivel(es), ${unico(resultado.vigas.map(v => `${v.b}×${v.h} cm`))}`,
    resultados: resultadosViga,
    niveles: nivelesRepetidos,
  });

  // 3. Columnas: una por nodo en cada nivel.
  const resultadosColumna: ResultadoCalculo[] = [];
  for (const columna of resultado.columnas) {
    const r = ejecutar(
      `Columna ${columna.columnaId}`,
      calcColumnas({
        b: columna.b,
        h: columna.h,
        alto: datos.alturaPiso,
        cant: 1,
        nVar: columna.nVar,
        dVar: columna.dVar,
        dEst: columna.dEst,
        rec: 4,
        fc: datos.fc,
        sis: datos.sistema,
      }),
      errores,
    );
    if (r) resultadosColumna.push(escalarResultado(r, nivelesRepetidos));
  }
  agregarPartida(partidas, {
    id: 'columnas',
    titulo: 'Columnas',
    detalle: `${resultado.columnas.length} columna(s) por nivel × ${nivelesRepetidos} nivel(es), ${unico(resultado.columnas.map(c => `${c.b}×${c.h} cm`))}`,
    resultados: resultadosColumna,
    niveles: nivelesRepetidos,
  });

  // 4. Muros: la misma planta se repite en todos los niveles.
  const resultadosMuro: ResultadoCalculo[] = [];
  for (const muro of resultado.muros) {
    const vano = muro.vano ?? 0;
    const aberturas = vano * Math.min(muro.altura, MURO.altoVanoAsumido);
    const r = ejecutar(
      `Muro ${muro.muroId}`,
      calcMuros({
        largo: muro.longitud,
        alto: muro.altura,
        aberturas,
        aparejo: 'soga',
        ladrillo: 'kk18',
        lb: 24,
        ab: 13,
        hb: 9,
        junta: 1.5,
        desL: 5,
        desM: 10,
        mezcla: 5,
        uso: datos.sistema === 'confinada' ? 'portante' : 'tabique',
      } satisfies ParamsMuros),
      errores,
    );
    if (r) resultadosMuro.push(escalarResultado(r, nivelesRepetidos));
  }
  agregarPartida(partidas, {
    id: 'muros',
    titulo: 'Muros de albañilería',
    detalle: `${resultado.muros.length} tramo(s) por nivel × ${nivelesRepetidos} nivel(es), ${unico(resultado.muros.map(m => `${(m.espesor * 100).toFixed(0)} cm`))}`,
    resultados: resultadosMuro,
    niveles: nivelesRepetidos,
  });

  // 5. Cimentación: una sola vez, no se multiplica por niveles.
  const resultadosCimiento: ResultadoCalculo[] = [];
  let corridos = 0;
  let zapatas = 0;
  for (const cimiento of resultado.cimientos) {
    if (cimiento.tipo === 'corrido') {
      corridos += 1;
      const r = ejecutar(
        `Cimiento ${cimiento.cimientoId}`,
        calcCimientos({
          largo: cimiento.largo ?? 0,
          ancho: cimiento.ancho,
          prof: CIMIENTO.profundidadMinima,
          esp: MURO.espesorSoga,
          alto: 0.30,
          altoCimiento: 0.50,
        }),
        errores,
      );
      if (r) resultadosCimiento.push(r);
      continue;
    }

    zapatas += 1;
    const columna = resultado.columnas.find(c => c.columnaId === cimiento.refId);
    const r = ejecutar(
      `Zapata ${cimiento.cimientoId}`,
      calcZapata({
        tipo: 'aislada',
        bCol: columna?.b ?? 25,
        hCol: columna?.h ?? 25,
        carga: cimiento.carga,
        suelo: datos.suelo,
        pa: datos.pa ?? 0,
        espesor: CIMIENTO.espesorZapata * 100,
        dVar: '1/2',
        fc: datos.fc,
        cant: 1,
        lado: cimiento.ancho,
      }),
      errores,
    );
    if (r) resultadosCimiento.push(r);
  }
  agregarPartida(partidas, {
    id: 'cimentacion',
    titulo: 'Cimentación',
    detalle: [
      corridos > 0 ? `${corridos} tramo(s) de cimiento corrido` : '',
      zapatas > 0 ? `${zapatas} zapata(s) aislada(s)` : '',
    ].filter(Boolean).join(' + ') || 'Sin elementos de cimentación',
    resultados: resultadosCimiento,
    niveles: 1,
  });

  // 6. Escalera: un tramo entre pisos.
  if (resultado.escalera) {
    const r = ejecutar(
      'Escalera',
      calcEscalera({
        altura: resultado.escalera.altura,
        ancho: resultado.escalera.ancho,
        huella: resultado.escalera.huella,
        lanza: resultado.escalera.lanzamiento,
        fc: datos.fc,
      }),
      errores,
    );
    if (r) {
      agregarPartida(partidas, {
        id: 'escalera',
        titulo: 'Escalera',
        detalle: `${resultado.escalera.contrahuellas} contrahuellas, ${resultado.escalera.huellas} huellas de ${resultado.escalera.huella} cm, ancho ${resultado.escalera.ancho.toFixed(2)} m`,
        resultados: [r],
        niveles: 1,
      });
    }
  }

  const avisos = [...AVISOS_GENERALES];
  if (resultado.requiereIngeniero) {
    avisos.unshift(
      'El modelo tiene chequeos rojos. Usa este metrado solo como estimación de materiales y lleva el modelo a un ingeniero antes de comprar.',
    );
  }
  if (resultado.motivos.length > 0) {
    avisos.push(`Motivos del modelo: ${resultado.motivos.slice(0, 3).join(' ')}`);
  }

  return {
    partidas,
    supuestos: [...SUPUESTOS_METRADO],
    avisos,
    errores,
    reglasVersion: resultado.reglasVersion,
    requiereIngeniero: resultado.requiereIngeniero,
  };
}

// ─── Helpers internos ────────────────────────────────────────────────────────

function ejecutar(
  origen: string,
  resultado: Resultado,
  errores: string[],
): ResultadoCalculo | null {
  if ('error' in resultado) {
    errores.push(`${origen}: ${resultado.error}`);
    return null;
  }
  return resultado;
}

/**
 * Multiplica un resultado por la cantidad de niveles. El modelo usa la misma
 * planta en todos los niveles; por eso es correcto escalar después de calcular
 * un nivel, en vez de volver a calcular la misma geometría.
 */
function escalarResultado(resultado: ResultadoCalculo, factor: number): ResultadoCalculo {
  if (factor === 1) return resultado;

  return {
    ...resultado,
    detalle: `${resultado.detalle} × ${factor} niveles`,
    mats: resultado.mats.map(mat => ({
      ...mat,
      cant: mat.cant * factor,
      comprar: mat.comprar * factor,
    })),
    pasos: [
      ...resultado.pasos,
      `   • Se multiplica por ${factor} nivel(es) porque la planta estructural se repite.`,
    ],
  };
}

function agregarPartida(
  partidas: PartidaMetrado[],
  datos: {
    id: string;
    titulo: string;
    detalle: string;
    resultados: ResultadoCalculo[];
    niveles: number;
  },
): void {
  if (datos.resultados.length === 0) return;

  const mats = acumularMateriales(datos.resultados);
  if (mats.length === 0) return;

  const resultado: ResultadoCalculo = {
    titulo: datos.titulo,
    detalle: datos.detalle,
    resumen: [
      { nombre: 'Elementos medidos', valor: datos.resultados.length, unidad: '' },
      { nombre: 'Niveles', valor: datos.niveles, unidad: '' },
      { nombre: 'Materiales distintos', valor: mats.length, unidad: '' },
    ],
    mats,
    avisos: [],
    pasos: [
      `1. ORIGEN: ${datos.detalle}.`,
      '2. MEDIDAS: salen del modelo estructural; el metrado no inventa luces ni secciones.',
      datos.niveles > 1
        ? `3. NIVELES: las cantidades se multiplican por ${datos.niveles} porque la planta se repite.`
        : '3. NIVELES: la partida se mide una sola vez.',
      '4. MATERIALES: se suman las cantidades de todos los elementos antes de redondear.',
      '5. ACERO: armado típico; el plano estructural define el armado final.',
    ],
  };

  partidas.push({
    id: datos.id,
    titulo: datos.titulo,
    detalle: datos.detalle,
    resultado,
  });
}

function acumularMateriales(resultados: ResultadoCalculo[]): MaterialResultado[] {
  const acumulado = new Map<string, { cant: number; comprar: number }>();

  for (const resultado of resultados) {
    for (const mat of resultado.mats) {
      const actual = acumulado.get(mat.id) ?? { cant: 0, comprar: 0 };
      actual.cant += mat.cant;
      actual.comprar += mat.comprar;
      acumulado.set(mat.id, actual);
    }
  }

  return [...acumulado.entries()]
    .filter(([, cantidades]) => cantidades.cant > 0)
    .map(([id, cantidades]) => ({
      id,
      cant: cantidades.cant,
      comprar: cantidades.comprar,
      desglose: 'Suma de los elementos del modelo para esta partida.',
    }));
}

function unico(valores: string[]): string {
  const lista = [...new Set(valores.filter(Boolean))];
  if (lista.length === 0) return 'sin medida';
  if (lista.length <= 3) return lista.join(' / ');
  return `${lista.slice(0, 3).join(' / ')} + ${lista.length - 3} más`;
}
