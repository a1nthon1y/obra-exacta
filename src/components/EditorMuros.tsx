import React, { useState } from 'react';
import type { MuroCandidato } from '../engine/modelo/geometria';

interface Props {
  catalogo: MuroCandidato[];
  omitidos: string[];
  vanos: Record<string, string>;
  onCambio: (cambio: { omitidos?: string[]; vanos?: Record<string, string> }) => void;
  sistema?: 'confinada' | 'porticos';
}

const GRUPOS: Array<{ dir: 'x' | 'y'; label: string }> = [
  { dir: 'x', label: 'Muros que corren en X (sobre ejes Y)' },
  { dir: 'y', label: 'Muros que corren en Y (sobre ejes X)' },
];

/**
 * Editor reutilizable de tramos de muro y vanos. Se usa igual en el wizard y
 * en el tablero para que el flujo sea uno solo y no haya dos fuentes de verdad.
 */
export const EditorMuros: React.FC<Props> = ({
  catalogo,
  omitidos,
  vanos,
  onCambio,
  sistema = 'confinada',
}) => {
  const omitidosSet = new Set(omitidos);
  const [resaltado, setResaltado] = useState<string | null>(null);
  const activos = catalogo.filter(c => !omitidosSet.has(c.vigaId));
  const maxX = Math.max(1, ...catalogo.map(c => Math.max(c.x0, c.x1)));
  const maxY = Math.max(1, ...catalogo.map(c => Math.max(c.y0, c.y1)));
  const netoTotal = activos.reduce((total, c) => {
    const texto = String(vanos[c.vigaId] ?? '').trim();
    const valor = texto === '' ? 0 : Number(texto);
    const vano = Number.isFinite(valor) && valor >= 0 ? Math.min(valor, c.longitud) : 0;
    return total + Math.max(0, c.longitud - vano);
  }, 0);

  const toggle = (vigaId: string, activo: boolean): void => {
    if (activo) {
      onCambio({ omitidos: omitidos.filter(id => id !== vigaId) });
    } else {
      onCambio({ omitidos: [...new Set([...omitidos, vigaId])] });
    }
  };

  const cambiarVano = (vigaId: string, texto: string): void => {
    const nuevos = { ...vanos };
    if (texto.trim() === '') {
      delete nuevos[vigaId];
    } else {
      nuevos[vigaId] = texto;
    }
    onCambio({ vanos: nuevos });
  };

  const etiquetaMuro = sistema === 'confinada' ? 'Muro portante' : 'Tabique de fachada';

  if (catalogo.length === 0) {
    return (
      <div className="editor-muros-vacio">
        Completa primero las medidas de la planta para editar muros y vanos.
      </div>
    );
  }

  return (
    <section className="editor-muros" aria-label="Muros y vanos">
      <div className="editor-muros-head">
        <div>
          <div className="editor-muros-title">Muros y vanos</div>
          <div className="form-hint">
            Desmarca los tramos donde no hay muro (cochera, ambientes abiertos o
            fachadas retiradas). El vano es el ancho total de puertas y ventanas
            del tramo: descuenta la densidad de muros (E.070) y el metrado de
            albañilería. Los dinteles no se diseñan en este modelo.
          </div>
        </div>
        <div className="editor-muros-acciones">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onCambio({ omitidos: [] })}
            disabled={omitidos.length === 0}
          >
            Activar todos
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onCambio({ vanos: {} })}
            disabled={Object.keys(vanos).length === 0}
          >
            Quitar vanos
          </button>
        </div>
      </div>

      <div className="editor-muros-resumen" aria-live="polite">
        <span>
          <b>{activos.length}</b> de <b>{catalogo.length}</b> tramos activos
        </span>
        <span>
          Longitud neta estimada: <b>{netoTotal.toFixed(2)} m</b>
        </span>
        <span className="editor-muros-nota">
          La densidad usa solo tramos con longitud neta ≥ 1.2 m.
        </span>
      </div>

      <div className="editor-muros-croquis">
        <svg
          viewBox={`-0.35 -0.35 ${maxX + 0.7} ${maxY + 0.7}`}
          role="img"
          aria-label="Croquis de la planta: cada línea es un tramo de muro candidato; rosa si está activo y punteada si no hay muro"
        >
          <rect
            x={0}
            y={0}
            width={maxX}
            height={maxY}
            className="editor-muros-croquis-borde"
          />
          {catalogo.map(c => {
            const activo = !omitidosSet.has(c.vigaId);
            const marcado = resaltado === c.vigaId;
            return (
              <line
                key={c.vigaId}
                x1={c.x0}
                y1={maxY - c.y0}
                x2={c.x1}
                y2={maxY - c.y1}
                className={`${activo ? 'tramo-activo' : 'tramo-inactivo'}${marcado ? ' resaltado' : ''}`}
              />
            );
          })}
        </svg>
        <div className="form-hint editor-muros-croquis-nota">
          Croquis esquemático de tu planta. Pasa el cursor o enfoca un tramo de la lista para
          ubicarlo.
        </div>
      </div>

      {GRUPOS.map(grupo => {
        const items = catalogo
          .filter(c => c.dir === grupo.dir)
          .sort((a, b) => a.ejeFijo - b.ejeFijo || a.desde - b.desde);
        if (items.length === 0) return null;
        return (
          <div className="editor-muros-grupo" key={grupo.dir} role="group" aria-label={grupo.label}>
            <div className="editor-muros-grupo-titulo">{grupo.label}</div>
            <div className="editor-muros-lista">
              {items.map(c => {
                const activo = !omitidosSet.has(c.vigaId);
                const textoVano = String(vanos[c.vigaId] ?? '');
                const numeroVano = textoVano.trim() === '' ? 0 : Number(textoVano);
                const vanoValido = textoVano.trim() === ''
                  || (Number.isFinite(numeroVano) && numeroVano >= 0);
                const excede = textoVano.trim() !== ''
                  && (!vanoValido || numeroVano > c.longitud + 1e-9);
                const vano = vanoValido ? Math.max(0, numeroVano) : 0;
                const neto = Math.max(0, c.longitud - Math.min(vano, c.longitud));
                const idCheck = `muro-${c.vigaId}`;
                const idVano = `vano-${c.vigaId}`;
                const idNeto = `neto-${c.vigaId}`;

                return (
                  <div
                    className={`editor-muro-item${activo ? '' : ' inactivo'}${resaltado === c.vigaId ? ' resaltado' : ''}`}
                    key={c.vigaId}
                    onMouseEnter={() => setResaltado(c.vigaId)}
                    onMouseLeave={() => setResaltado(actual => (actual === c.vigaId ? null : actual))}
                    onFocus={() => setResaltado(c.vigaId)}
                    onBlur={() => setResaltado(actual => (actual === c.vigaId ? null : actual))}
                  >
                    <label className="editor-muro-check" htmlFor={idCheck}>
                      <input
                        id={idCheck}
                        type="checkbox"
                        checked={activo}
                        onChange={e => toggle(c.vigaId, e.target.checked)}
                      />
                      <span>
                        <b>{etiquetaMuro} · {c.etiqueta}</b>
                        <small>{c.vigaId} · tramo {c.longitud.toFixed(2)} m</small>
                      </span>
                    </label>

                    <div className="editor-muro-vano">
                      <label htmlFor={idVano}>Vano total (m)</label>
                      <input
                        id={idVano}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={c.longitud}
                        step="0.1"
                        value={textoVano}
                        onChange={e => cambiarVano(c.vigaId, e.target.value)}
                        disabled={!activo}
                        placeholder="0"
                        aria-describedby={idNeto}
                        aria-invalid={excede}
                      />
                    </div>

                    <div
                      id={idNeto}
                      className={`editor-muro-neto${excede ? ' error' : ''}${!activo ? ' sin-muro' : ''}`}
                    >
                      {!activo
                        ? 'Se elimina el muro de este tramo'
                        : excede
                          ? `Revisa: el vano supera el tramo de ${c.longitud.toFixed(2)} m`
                          : `Longitud neta: ${neto.toFixed(2)} m`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
};
