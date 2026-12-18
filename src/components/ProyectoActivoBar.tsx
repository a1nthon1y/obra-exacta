import React from 'react';
import { useObraStore } from '../store/obraStore';
import { useModoEdificio } from '../store/modoEdificio';

/**
 * Contexto visible antes de calcular.
 *
 * Sin este bloque, una calculadora abierta dentro de un edificio de 3–5 pisos
 * se ve igual que una casa y la partida termina guardándose en el piso activo
 * sin que el usuario lo note.
 */
export const ProyectoActivoBar: React.FC = () => {
  const { proyectoActivo: proyecto } = useModoEdificio();
  const pisoActivo = useObraStore(s => s.pisoActivo);
  const setPisoActivo = useObraStore(s => s.setPisoActivo);
  const setProyectoActivo = useObraStore(s => s.setProyectoActivo);

  if (!proyecto) return null;

  return (
    <div
      role="group"
      aria-label="Proyecto activo"
      className="proyecto-bar"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        flexWrap: 'wrap',
        background: 'var(--c-surface2)',
        border: '1.5px solid var(--c-accent)',
        borderRadius: 'var(--radius-sm)',
        padding: '10px 12px',
        marginBottom: 12,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: '0.66rem',
            color: 'var(--c-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
          }}
        >
          Modo Edificio 3–5 · solo metrado con planos
        </div>
        <div
          style={{
            fontSize: '0.86rem',
            fontWeight: 800,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          🏢 {proyecto.nombre} · Piso {pisoActivo} de {proyecto.pisos}
        </div>
        <div style={{ fontSize: '0.7rem', color: 'var(--c-muted)', marginTop: 2 }}>
          Las partidas que guardes quedarán en este piso. Usa las medidas del plano.
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
        <select
          aria-label="Piso activo del proyecto"
          value={pisoActivo}
          onChange={e => setPisoActivo(Number(e.target.value))}
          style={{
            background: 'var(--c-field)',
            border: '1.5px solid var(--c-border)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--c-text)',
            fontFamily: 'inherit',
            fontSize: '0.84rem',
            padding: '7px 8px',
            flexShrink: 0,
          }}
        >
          {Array.from({ length: proyecto.pisos }, (_, i) => i + 1).map(n => (
            <option key={n} value={n}>Piso {n}</option>
          ))}
        </select>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setProyectoActivo(null)}
          title="Salir del proyecto de edificio y volver a las calculadoras de casa 1–2 pisos"
          style={{
            padding: '7px 10px',
            fontSize: '0.76rem',
            whiteSpace: 'nowrap',
          }}
        >
          Salir a modo casa
        </button>
      </div>
    </div>
  );
};
