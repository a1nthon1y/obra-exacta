import React from 'react';
import { segmentosSolidoMuro } from '../engine/modelo/geometria';
import type { ModeloEstructural, ResultadoModelo } from '../engine/modelo';
import type { SeleccionElemento, TipoElementoModelo } from './fichaModelo';

interface Props {
  modelo: ModeloEstructural;
  resultado: ResultadoModelo;
  seleccion?: SeleccionElemento | null;
  onSeleccion?: (seleccion: SeleccionElemento) => void;
}

const VB = { w: 560, h: 470, pad: 28 };
const COS30 = Math.cos(Math.PI / 6);
const SIN30 = Math.sin(Math.PI / 6);
const EXAGERACION_VERTICAL = 1.6;

type Punto3D = [number, number, number];
type Punto2D = { x: number; y: number };

function proyectar(x: number, y: number, z: number): Punto2D {
  return {
    x: (x - y) * COS30,
    y: (x + y) * SIN30 - z * EXAGERACION_VERTICAL,
  };
}

/**
 * Vista isométrica esquemática del mismo modelo. No usa Three.js a propósito:
 * es liviana, determinista y funciona en cualquier teléfono. La altura está
 * exagerada 1.6× para que se lea la estructura.
 */
export const ModeloIsometrico3D: React.FC<Props> = ({
  modelo,
  resultado,
  seleccion,
  onSeleccion,
}) => {
  const { largo, ancho } = modelo.datos;
  const altura = modelo.datos.alturaPiso;
  const maxCota = Math.max(...modelo.niveles.map(n => n.cota), altura);

  const referencias: Punto3D[] = [
    [0, 0, 0], [largo, 0, 0], [0, ancho, 0], [largo, ancho, 0],
    [0, 0, maxCota], [largo, 0, maxCota], [0, ancho, maxCota], [largo, ancho, maxCota],
    [largo + 1.3, 0, 0], [largo + 1.3, 0, maxCota],
    [0, ancho + 0.8, 0], [-0.5, ancho + 0.5, 0],
  ];

  const proyectados = referencias.map(([x, y, z]) => proyectar(x, y, z));
  const minX = Math.min(...proyectados.map(p => p.x));
  const maxX = Math.max(...proyectados.map(p => p.x));
  const minY = Math.min(...proyectados.map(p => p.y));
  const maxY = Math.max(...proyectados.map(p => p.y));
  const escala = Math.min(
    (VB.w - 2 * VB.pad) / (maxX - minX),
    (VB.h - 2 * VB.pad) / (maxY - minY),
  );
  const offsetX = VB.pad + (VB.w - 2 * VB.pad - (maxX - minX) * escala) / 2 - minX * escala;
  const offsetY = VB.pad + (VB.h - 2 * VB.pad - (maxY - minY) * escala) / 2 - minY * escala;

  const P = (x: number, y: number, z: number): [number, number] => {
    const p = proyectar(x, y, z);
    return [offsetX + p.x * escala, offsetY + p.y * escala];
  };

  const poly = (puntos: Punto3D[]): string => puntos
    .map(([x, y, z]) => P(x, y, z).join(','))
    .join(' ');

  const columnaPorId = new Map(resultado.columnas.map(c => [c.columnaId, c]));
  const cimientoPorId = new Map(resultado.cimientos.map(c => [c.cimientoId, c]));

  const activo = (tipo: TipoElementoModelo, id: string) =>
    seleccion?.tipo === tipo && seleccion.id === id;

  /** Mismo patrón táctil/teclado que la planta 2D. */
  const clic = (tipo: TipoElementoModelo, id: string) => {
    if (!onSeleccion) return {};
    return {
      onClick: () => onSeleccion({ tipo, id }),
      style: { cursor: 'pointer' },
      role: 'button' as const,
      tabIndex: 0,
      onKeyDown: (evento: React.KeyboardEvent<SVGElement>) => {
        if (evento.key === 'Enter' || evento.key === ' ') {
          evento.preventDefault();
          onSeleccion({ tipo, id });
        }
      },
    };
  };

  const base = (z = 0): string => poly([[0, 0, z], [largo, 0, z], [largo, ancho, z], [0, ancho, z]]);

  const [vx1, vy1] = P(largo + 0.8, 0, 0);
  const [vx2, vy2] = P(largo + 0.8, 0, maxCota);
  const [etiquetaX, etiquetaXy] = P(largo + 0.4, 0, 0);
  const [etiquetaYx, etiquetaYy] = P(0, ancho + 0.4, 0);

  return (
    <div className="viewer-2d">
      <svg
        viewBox={`0 0 ${VB.w} ${VB.h}`}
        role="img"
        aria-label="Volumen isométrico esquemático de la casa con losas, vigas, columnas, muros y cimentación. Toca un elemento para ver su ficha."
      >
        <rect x="0" y="0" width={VB.w} height={VB.h} fill="#070b14" />

        <text x="8" y="15" fill="#64748b" fontSize="8.5" fontFamily="monospace">
          VOLUMEN ESQUEMÁTICO · ALTURA ×{EXAGERACION_VERTICAL.toFixed(1)}
        </text>
        <text x={VB.w - 8} y="15" fill="#64748b" fontSize="8" fontFamily="monospace" textAnchor="end">
          SIN ESCALA
        </text>

        {/* Terreno y ejes de planta */}
        <polygon points={base(0)} fill="rgba(30,41,59,0.32)" stroke="#334155" strokeWidth={1} />
        {modelo.planta.ejesX.map(eje => {
          const [x1, y1] = P(eje.pos, 0, 0);
          const [x2, y2] = P(eje.pos, ancho, 0);
          return (
            <line
              key={`suelo-x-${eje.id}`}
              x1={x1} y1={y1} x2={x2} y2={y2}
              stroke="#1e293b" strokeWidth={0.7} strokeDasharray="3 4"
            />
          );
        })}
        {modelo.planta.ejesY.map(eje => {
          const [x1, y1] = P(0, eje.pos, 0);
          const [x2, y2] = P(largo, eje.pos, 0);
          return (
            <line
              key={`suelo-y-${eje.id}`}
              x1={x1} y1={y1} x2={x2} y2={y2}
              stroke="#1e293b" strokeWidth={0.7} strokeDasharray="3 4"
            />
          );
        })}

        {/* Cimentación */}
        {modelo.elementos.cimientos.map(cimiento => {
          const pred = cimientoPorId.get(cimiento.id);
          if (cimiento.tipo === 'corrido') {
            if (
              cimiento.x0 === undefined || cimiento.y0 === undefined
              || cimiento.x1 === undefined || cimiento.y1 === undefined
            ) return null;

            const [x1, y1] = P(cimiento.x0, cimiento.y0, 0);
            const [x2, y2] = P(cimiento.x1, cimiento.y1, 0);
            const esActivo = activo('cimiento', cimiento.id);
            return (
              <g key={cimiento.id} {...clic('cimiento', cimiento.id)}>
                <title>{`Cimiento corrido ${cimiento.id}`}</title>
                <line
                  x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke={esActivo ? '#fde68a' : '#f59e0b'}
                  strokeOpacity={esActivo ? 0.8 : 0.35}
                  strokeWidth={Math.max(4, (pred?.ancho ?? 0.5) * escala * 0.7)}
                  strokeLinecap="square"
                />
                <line
                  x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke="transparent" strokeWidth={12} pointerEvents="stroke"
                />
              </g>
            );
          }

          if (cimiento.x === undefined || cimiento.y === undefined) return null;
          const lado = pred?.ancho ?? 0.9;
          const x = cimiento.x;
          const y = cimiento.y;
          const esActivo = activo('cimiento', cimiento.id);
          return (
            <g key={cimiento.id} {...clic('cimiento', cimiento.id)}>
              <title>{`Zapata aislada ${cimiento.id}`}</title>
              <polygon
                points={poly([
                  [x - lado / 2, y - lado / 2, 0],
                  [x + lado / 2, y - lado / 2, 0],
                  [x + lado / 2, y + lado / 2, 0],
                  [x - lado / 2, y + lado / 2, 0],
                ])}
                fill={esActivo ? 'rgba(251,191,36,0.42)' : 'rgba(245,158,11,0.18)'}
                stroke={esActivo ? '#fde68a' : '#f59e0b'}
                strokeWidth={esActivo ? 1.8 : 1}
              />
            </g>
          );
        })}

        {/* Escalera: peldaños simples sobre el primer paño */}
        {modelo.elementos.escalera && (() => {
          const esc = modelo.elementos.escalera!;
          const pasos = 5;
          const esActivo = activo('escalera', 'escalera');
          return (
            <g {...clic('escalera', 'escalera')}>
              <title>Escalera</title>
              {Array.from({ length: pasos }, (_, i) => {
                const h = ((i + 1) / pasos) * altura;
                const yA = esc.y0 + (i / pasos) * esc.largo;
                const yB = esc.y0 + ((i + 1) / pasos) * esc.largo;
                return (
                  <g key={`escalera-${i}`}>
                    <polygon
                      points={poly([
                        [esc.x0, yA, h], [esc.x0 + esc.ancho, yA, h],
                        [esc.x0 + esc.ancho, yB, h], [esc.x0, yB, h],
                      ])}
                      fill={esActivo ? 'rgba(196,181,253,0.36)' : 'rgba(167,139,250,0.18)'}
                      stroke={esActivo ? '#c4b5fd' : 'rgba(167,139,250,0.5)'}
                      strokeWidth={esActivo ? 1.2 : 0.6}
                    />
                    <polygon
                      points={poly([
                        [esc.x0, yA, 0], [esc.x0 + esc.ancho, yA, 0],
                        [esc.x0 + esc.ancho, yA, h], [esc.x0, yA, h],
                      ])}
                      fill={esActivo ? 'rgba(196,181,253,0.2)' : 'rgba(167,139,250,0.1)'}
                      stroke={esActivo ? '#c4b5fd' : 'rgba(167,139,250,0.4)'}
                      strokeWidth={esActivo ? 1.2 : 0.6}
                    />
                  </g>
                );
              })}
            </g>
          );
        })()}

        {/* Niveles: muros, columnas, losa y vigas */}
        {modelo.niveles.map(nivel => {
          const zBase = nivel.cota - altura;
          const zTop = nivel.cota;
          const esAzotea = nivel.tipo === 'azotea';

          return (
            <g key={nivel.id}>
              {modelo.elementos.muros.map(muro => {
                const esActivo = activo('muro', muro.id);
                const segmentos = segmentosSolidoMuro(muro);
                return (
                  <g key={`muro-${nivel.id}-${muro.id}`} {...clic('muro', muro.id)}>
                    <title>
                      {`Muro ${muro.id}${muro.vano > 0 ? ` · vano ${muro.vano.toFixed(2)} m` : ''}`}
                    </title>
                    {segmentos.map((segmento, indice) => (
                      <polygon
                        key={`${muro.id}-${indice}`}
                        points={poly([
                          [segmento.x0, segmento.y0, zBase], [segmento.x1, segmento.y1, zBase],
                          [segmento.x1, segmento.y1, zTop], [segmento.x0, segmento.y0, zTop],
                        ])}
                        fill={
                          esActivo
                            ? 'rgba(251,113,133,0.34)'
                            : (esAzotea ? 'rgba(244,114,182,0.05)' : 'rgba(244,114,182,0.1)')
                        }
                        stroke={esActivo ? '#fda4af' : 'rgba(244,114,182,0.32)'}
                        strokeWidth={esActivo ? 1.8 : 0.8}
                      />
                    ))}
                  </g>
                );
              })}

              {modelo.elementos.columnas.map(columna => {
                const pred = columnaPorId.get(columna.id);
                const [x1, y1] = P(columna.x, columna.y, zBase);
                const [x2, y2] = P(columna.x, columna.y, zTop);
                const esActivo = activo('columna', columna.id);
                return (
                  <g key={`columna-${nivel.id}-${columna.id}`} {...clic('columna', columna.id)}>
                    <title>{`Columna ${columna.id}`}</title>
                    <line
                      x1={x1} y1={y1} x2={x2} y2={y2}
                      stroke={esActivo ? '#fef3c7' : '#fbbf24'}
                      strokeWidth={Math.max(2.2, ((pred?.b ?? 13) / 100) * escala * 0.8) + (esActivo ? 1.2 : 0)}
                      strokeLinecap="round"
                    />
                    <line
                      x1={x1} y1={y1} x2={x2} y2={y2}
                      stroke="transparent" strokeWidth={11} pointerEvents="stroke"
                    />
                  </g>
                );
              })}

              {modelo.planta.panos.map(pano => {
                const esActivo = activo('losa', pano.id);
                return (
                  <g key={`losa-${nivel.id}-${pano.id}`} {...clic('losa', pano.id)}>
                    <title>{`Losa ${pano.id}`}</title>
                    <polygon
                      points={poly([
                        [pano.x0, pano.y0, zTop], [pano.x1, pano.y0, zTop],
                        [pano.x1, pano.y1, zTop], [pano.x0, pano.y1, zTop],
                      ])}
                      fill={
                        esActivo
                          ? 'rgba(56,189,248,0.26)'
                          : (esAzotea ? 'rgba(56,189,248,0.11)' : 'rgba(56,189,248,0.05)')
                      }
                      stroke={esActivo ? '#7dd3fc' : (esAzotea ? '#38bdf8' : '#1e3a5f')}
                      strokeWidth={esActivo ? 1.8 : (esAzotea ? 1.4 : 0.8)}
                    />
                  </g>
                );
              })}

              {modelo.elementos.vigas.map(viga => {
                const [x1, y1] = P(viga.x0, viga.y0, zTop);
                const [x2, y2] = P(viga.x1, viga.y1, zTop);
                const esActivo = activo('viga', viga.id);
                return (
                  <g key={`viga-${nivel.id}-${viga.id}`} {...clic('viga', viga.id)}>
                    <title>{`Viga ${viga.id}`}</title>
                    <line
                      x1={x1} y1={y1} x2={x2} y2={y2}
                      stroke={esActivo ? '#e0f2fe' : '#38bdf8'}
                      strokeWidth={esActivo ? 4 : 2.6}
                      strokeOpacity={0.95} strokeLinecap="square"
                    />
                    <line
                      x1={x1} y1={y1} x2={x2} y2={y2}
                      stroke="transparent" strokeWidth={10} pointerEvents="stroke"
                    />
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* Línea de niveles y etiquetas */}
        <line x1={vx1} y1={vy1} x2={vx2} y2={vy2} stroke="#334155" strokeWidth={0.8} strokeDasharray="3 4" />
        {modelo.niveles.map(nivel => {
          const [lx, ly] = P(largo + 0.8, 0, nivel.cota);
          return (
            <g key={`nivel-${nivel.id}`}>
              <line x1={lx - 3} y1={ly} x2={lx + 3} y2={ly} stroke="#64748b" strokeWidth={0.8} />
              <text
                x={lx + 5} y={ly + 3}
                fill="#94a3b8" fontSize={8} fontFamily="monospace" textAnchor="start"
              >
                {nivel.id}{nivel.tipo === 'azotea' ? ' AZOTEA' : ''} +{nivel.cota.toFixed(2)}
              </text>
            </g>
          );
        })}

        <text x={etiquetaX} y={etiquetaXy + 4} fill="#64748b" fontSize={8} fontFamily="monospace" textAnchor="start">X</text>
        <text x={etiquetaYx} y={etiquetaYy + 3} fill="#64748b" fontSize={8} fontFamily="monospace" textAnchor="middle">Y</text>

        <text
          x={VB.w - 8} y={VB.h - 6}
          fill="#f59e0b" fontSize={7.5} fontWeight={700} fontFamily="monospace"
          textAnchor="end" opacity={0.85}
        >
          ORIENTATIVO · no para construcción
        </text>
      </svg>

      <div className="modelo-leyenda">
        <span><i className="leg-col" />Columnas</span>
        <span><i className="leg-viga" />Vigas</span>
        <span><i className="leg-muro" />Muros</span>
        <span><i className="leg-losa" />Losa</span>
        <span><i className="leg-cim" />Cimentación</span>
        {modelo.elementos.escalera && <span><i className="leg-esc" />Escalera</span>}
        {onSeleccion && (
          <span className="modelo-leyenda-nota">Toca un elemento para ver su ficha</span>
        )}
        <span className="modelo-leyenda-nota">
          Altura exagerada {EXAGERACION_VERTICAL.toFixed(1)}× · {modelo.niveles.length} nivel(es) · sin escala
        </span>
      </div>
    </div>
  );
};
