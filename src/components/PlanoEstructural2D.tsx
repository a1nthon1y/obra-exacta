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

const VB = { w: 560, h: 430, left: 58, right: 24, top: 28, bottom: 66 };

/**
 * Planta estructural 2D dibujada desde el modelo, no desde el 3D.
 * Muestra ejes, paños, vigas, columnas, muros, cimentación y escalera.
 */
export const PlanoEstructural2D: React.FC<Props> = ({
  modelo,
  resultado,
  seleccion,
  onSeleccion,
}) => {
  const { largo, ancho } = modelo.datos;
  const disponibleX = VB.w - VB.left - VB.right;
  const disponibleY = VB.h - VB.top - VB.bottom;
  const escala = Math.min(disponibleX / largo, disponibleY / ancho);
  const planW = largo * escala;
  const planH = ancho * escala;
  const origenX = VB.left + (disponibleX - planW) / 2;
  const origenY = VB.top + (disponibleY - planH) / 2;

  const px = (x: number): number => origenX + x * escala;
  const py = (y: number): number => origenY + (ancho - y) * escala;

  const planBottom = origenY + planH;
  const planLeft = origenX;

  const losaPorPano = new Map(resultado.losas.map(l => [l.panoId, l]));
  const columnaPorId = new Map(resultado.columnas.map(c => [c.columnaId, c]));
  const cimientoPorId = new Map(resultado.cimientos.map(c => [c.cimientoId, c]));

  const activo = (tipo: TipoElementoModelo, id: string) =>
    seleccion?.tipo === tipo && seleccion.id === id;

  /** Props comunes para que un elemento del SVG abra su ficha. */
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

  const cotaH = (x1: number, x2: number, y: number, texto: string, fontSize = 8) => {
    const xm = (x1 + x2) / 2;
    return (
      <g>
        <line
          x1={x1} y1={y} x2={x2} y2={y}
          stroke="#94a3b8" strokeWidth={1}
          markerStart="url(#plano-flecha)" markerEnd="url(#plano-flecha)"
        />
        <line x1={x1} y1={y - 4} x2={x1} y2={y + 4} stroke="#94a3b8" strokeWidth={0.8} />
        <line x1={x2} y1={y - 4} x2={x2} y2={y + 4} stroke="#94a3b8" strokeWidth={0.8} />
        <text
          x={xm} y={y + fontSize + 2}
          fill="#cbd5e1" fontSize={fontSize} fontFamily="monospace"
          textAnchor="middle" paintOrder="stroke" stroke="#070b14" strokeWidth={3}
        >
          {texto}
        </text>
      </g>
    );
  };

  const cotaV = (y1: number, y2: number, x: number, texto: string) => {
    const ym = (y1 + y2) / 2;
    return (
      <g>
        <line
          x1={x} y1={y1} x2={x} y2={y2}
          stroke="#94a3b8" strokeWidth={1}
          markerStart="url(#plano-flecha)" markerEnd="url(#plano-flecha)"
        />
        <line x1={x - 4} y1={y1} x2={x + 4} y2={y1} stroke="#94a3b8" strokeWidth={0.8} />
        <line x1={x - 4} y1={y2} x2={x + 4} y2={y2} stroke="#94a3b8" strokeWidth={0.8} />
        <text
          x={x - 5} y={ym}
          transform={`rotate(-90 ${x - 5} ${ym})`}
          fill="#cbd5e1" fontSize={8} fontFamily="monospace"
          textAnchor="middle" paintOrder="stroke" stroke="#070b14" strokeWidth={3}
        >
          {texto}
        </text>
      </g>
    );
  };

  const ejesX = modelo.planta.ejesX;
  const ejesY = modelo.planta.ejesY;
  const escalera = modelo.elementos.escalera;
  const huellasEscalera = Math.min(10, Math.max(2, resultado.escalera?.huellas ?? 8));

  return (
    <div className="viewer-2d">
      <svg
        viewBox={`0 0 ${VB.w} ${VB.h}`}
        role="img"
        aria-label="Planta estructural orientativa con ejes, paños, vigas, columnas, muros y cimientos; toca un elemento para ver su ficha"
      >
        <defs>
          <marker
            id="plano-flecha"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#94a3b8" />
          </marker>
          <marker
            id="plano-vigueta"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#38bdf8" />
          </marker>
        </defs>

        <rect x="0" y="0" width={VB.w} height={VB.h} fill="#070b14" />

        <text x="8" y="15" fill="#64748b" fontSize="8.5" fontFamily="monospace">
          PLANTA ESTRUCTURAL · NIVEL BASE
        </text>
        <text x={VB.w - 8} y="15" fill="#64748b" fontSize="8" fontFamily="monospace" textAnchor="end">
          SIN ESCALA
        </text>

        {/* Ejes estructurales */}
        {ejesX.map(eje => (
          <line
            key={`eje-${eje.id}`}
            x1={px(eje.pos)} y1={py(ancho)}
            x2={px(eje.pos)} y2={py(0)}
            stroke="#26334a" strokeWidth={0.7} strokeDasharray="3 4"
          />
        ))}
        {ejesY.map(eje => (
          <line
            key={`eje-${eje.id}`}
            x1={px(0)} y1={py(eje.pos)}
            x2={px(largo)} y2={py(eje.pos)}
            stroke="#26334a" strokeWidth={0.7} strokeDasharray="3 4"
          />
        ))}

        {/* Paños de losa y dirección de viguetas */}
        {modelo.planta.panos.map(pano => {
          const losa = losaPorPano.get(pano.id);
          const anchoPx = pano.anchoX * escala;
          const altoPx = pano.anchoY * escala;
          const cx = px((pano.x0 + pano.x1) / 2);
          const cy = py((pano.y0 + pano.y1) / 2);
          const flecha = Math.max(14, Math.min(anchoPx, altoPx) * 0.32);

          return (
            <g key={pano.id} {...clic('losa', pano.id)}>
              <title>{`Losa ${pano.id}`}</title>
              <rect
                x={px(pano.x0)} y={py(pano.y1)}
                width={anchoPx} height={altoPx}
                fill={activo('losa', pano.id) ? 'rgba(251,191,36,0.12)' : 'rgba(56,189,248,0.055)'}
                stroke={activo('losa', pano.id) ? '#fbbf24' : '#1e3a5f'}
                strokeWidth={activo('losa', pano.id) ? 1.8 : 0.8}
              />
              {anchoPx > 54 && altoPx > 34 && (
                <text
                  x={cx} y={cy - 4}
                  fill="#64748b" fontSize={8.5} fontFamily="monospace" textAnchor="middle"
                >
                  {losa?.espesor ?? '—'} cm
                </text>
              )}
              {anchoPx > 38 && altoPx > 30 && (
                pano.direccionViguetas === 'x' ? (
                  <line
                    x1={cx - flecha / 2} y1={cy + 10}
                    x2={cx + flecha / 2} y2={cy + 10}
                    stroke="#38bdf8" strokeWidth={1} opacity={0.7}
                    markerEnd="url(#plano-vigueta)"
                  />
                ) : (
                  <line
                    x1={cx + 10} y1={cy + flecha / 2}
                    x2={cx + 10} y2={cy - flecha / 2}
                    stroke="#38bdf8" strokeWidth={1} opacity={0.7}
                    markerEnd="url(#plano-vigueta)"
                  />
                )
              )}
            </g>
          );
        })}

        {/* Cimentación: corrido bajo muros o zapatas aisladas bajo columnas */}
        {modelo.elementos.cimientos.map(cimiento => {
          const pred = cimientoPorId.get(cimiento.id);
          if (cimiento.tipo === 'corrido') {
            if (
              cimiento.x0 === undefined || cimiento.y0 === undefined
              || cimiento.x1 === undefined || cimiento.y1 === undefined
            ) return null;

            return (
              <line
                key={cimiento.id}
                {...clic('cimiento', cimiento.id)}
                x1={px(cimiento.x0)} y1={py(cimiento.y0)}
                x2={px(cimiento.x1)} y2={py(cimiento.y1)}
                stroke={activo('cimiento', cimiento.id) ? '#fde68a' : '#f59e0b'}
                strokeWidth={Math.max(2, (pred?.ancho ?? 0.5) * escala * 0.75)}
                strokeOpacity={activo('cimiento', cimiento.id) ? 0.8 : 0.22}
                strokeDasharray="6 4" strokeLinecap="square"
              />
            );
          }

          if (cimiento.x === undefined || cimiento.y === undefined) return null;
          const lado = (pred?.ancho ?? 0.9) * escala;
          return (
            <rect
              key={cimiento.id}
              {...clic('cimiento', cimiento.id)}
              x={px(cimiento.x) - lado / 2} y={py(cimiento.y) - lado / 2}
              width={lado} height={lado}
              fill={activo('cimiento', cimiento.id) ? 'rgba(251,191,36,0.14)' : 'none'}
              stroke={activo('cimiento', cimiento.id) ? '#fde68a' : '#f59e0b'}
              strokeWidth={activo('cimiento', cimiento.id) ? 2 : 1}
              strokeDasharray="5 4"
              opacity={activo('cimiento', cimiento.id) ? 1 : 0.6}
            />
          );
        })}

        {/* Muros: se dibujan antes de las vigas para que la solera quede encima.
            Los vanos declarados se dibujan como huecos reales en el tramo. */}
        {modelo.elementos.muros.map(muro => (
          <React.Fragment key={muro.id}>
            {segmentosSolidoMuro(muro).map((segmento, indice) => (
              <line
                key={`${muro.id}-${indice}`}
                {...clic('muro', muro.id)}
                x1={px(segmento.x0)} y1={py(segmento.y0)}
                x2={px(segmento.x1)} y2={py(segmento.y1)}
                stroke={activo('muro', muro.id) ? '#fbbf24' : '#f472b6'}
                strokeWidth={Math.max(2.4, muro.espesor * escala)}
                strokeOpacity={activo('muro', muro.id) ? 0.95 : 0.5}
                strokeLinecap="butt"
              />
            ))}
            {muro.vano > 0 && (
              <line
                x1={px(muro.x0)} y1={py(muro.y0)}
                x2={px(muro.x1)} y2={py(muro.y1)}
                stroke="#f472b6"
                strokeWidth={0.8}
                strokeDasharray="3 4"
                strokeOpacity={0.45}
                pointerEvents="none"
              />
            )}
          </React.Fragment>
        ))}

        {/* Vigas */}
        {modelo.elementos.vigas.map(viga => (
          <line
            key={viga.id}
            {...clic('viga', viga.id)}
            x1={px(viga.x0)} y1={py(viga.y0)}
            x2={px(viga.x1)} y2={py(viga.y1)}
            stroke={activo('viga', viga.id) ? '#fbbf24' : '#38bdf8'}
            strokeWidth={activo('viga', viga.id) ? 4 : 2.8}
            strokeLinecap="square"
          />
        ))}

        {/* Columnas, dibujadas a escala de su sección */}
        {modelo.elementos.columnas.map(columna => {
          const pred = columnaPorId.get(columna.id);
          const b = Math.max(5, ((pred?.b ?? 13) / 100) * escala);
          const h = Math.max(5, ((pred?.h ?? 25) / 100) * escala);
          return (
            <rect
              key={columna.id}
              {...clic('columna', columna.id)}
              x={px(columna.x) - b / 2} y={py(columna.y) - h / 2}
              width={b} height={h}
              fill={activo('columna', columna.id) ? '#fde68a' : '#fbbf24'}
              stroke={activo('columna', columna.id) ? '#ffffff' : '#0b1329'}
              strokeWidth={activo('columna', columna.id) ? 1.6 : 1}
            />
          );
        })}

        {/* Escalera */}
        {escalera && (
          <g {...clic('escalera', 'escalera')}>
            <title>Escalera</title>
            <rect
              x={px(escalera.x0)} y={py(escalera.y0 + escalera.largo)}
              width={escalera.ancho * escala} height={escalera.largo * escala}
              fill={activo('escalera', 'escalera') ? 'rgba(251,191,36,0.18)' : 'rgba(167,139,250,0.12)'}
              stroke={activo('escalera', 'escalera') ? '#fbbf24' : '#a78bfa'}
              strokeWidth={activo('escalera', 'escalera') ? 2 : 1.2}
            />
            {Array.from({ length: huellasEscalera - 1 }, (_, i) => {
              const yy = py(escalera.y0 + escalera.largo) + ((i + 1) / huellasEscalera) * escalera.largo * escala;
              return (
                <line
                  key={`huella-${i}`}
                  x1={px(escalera.x0)} y1={yy}
                  x2={px(escalera.x0 + escalera.ancho)} y2={yy}
                  stroke="#a78bfa" strokeWidth={0.6} opacity={0.6}
                />
              );
            })}
            <text
              x={px(escalera.x0 + escalera.ancho / 2)}
              y={py(escalera.y0 + escalera.largo / 2) + 3}
              fill="#c4b5fd" fontSize={8} fontFamily="monospace" textAnchor="middle"
            >
              ESC
            </text>
          </g>
        )}

        {/* Etiquetas de ejes */}
        {ejesX.map(eje => (
          <text
            key={`etiqueta-${eje.id}`}
            x={px(eje.pos)} y={planBottom + 12}
            fill="#64748b" fontSize={8} fontFamily="monospace" textAnchor="middle"
          >
            {eje.id}
          </text>
        ))}
        {ejesY.map(eje => (
          <text
            key={`etiqueta-${eje.id}`}
            x={planLeft - 7} y={py(eje.pos) + 3}
            fill="#64748b" fontSize={8} fontFamily="monospace" textAnchor="end"
          >
            {eje.id}
          </text>
        ))}

        {/* Cotas por paño y cota general */}
        {ejesX.slice(0, -1).map((eje, i) => (
          <React.Fragment key={`cota-x-${eje.id}`}>
            {cotaH(px(eje.pos), px(ejesX[i + 1].pos), planBottom + 24, (ejesX[i + 1].pos - eje.pos).toFixed(2))}
          </React.Fragment>
        ))}
        {cotaH(px(0), px(largo), planBottom + 45, `${largo.toFixed(2)} m`, 9)}

        {ejesY.slice(0, -1).map((eje, i) => (
          <React.Fragment key={`cota-y-${eje.id}`}>
            {cotaV(py(ejesY[i + 1].pos), py(eje.pos), planLeft - 22, (ejesY[i + 1].pos - eje.pos).toFixed(2))}
          </React.Fragment>
        ))}
        {cotaV(py(ancho), py(0), planLeft - 42, `${ancho.toFixed(2)} m`)}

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
        {escalera && <span><i className="leg-esc" />Escalera</span>}
        <span className="modelo-leyenda-nota">
          Cotas en metros · {modelo.niveles.length} nivel(es) · planta sin escala
          {onSeleccion ? ' · toca un elemento para ver su ficha' : ''}
        </span>
      </div>
    </div>
  );
};
