import React from 'react';
import type { EtapaId } from '../config/etapas';
import type { ResultadoModelo } from '../engine/modelo';
import type { FichaElemento } from './fichaModelo';

interface Props {
  ficha: FichaElemento;
  resultado: ResultadoModelo;
  onCerrar: () => void;
  onAbrirCalculadora: (id: EtapaId) => void;
}

/**
 * Ficha de un elemento seleccionado en el plano. No edita el modelo: muestra
 * la medida que ya calculó el motor y ofrece abrir la calculadora experta con
 * el contexto de la casa.
 */
export const ModeloFicha: React.FC<Props> = ({
  ficha,
  resultado,
  onCerrar,
  onAbrirCalculadora,
}) => (
  <div className="sugerir-card modelo-ficha" role="region" aria-label={`Ficha de ${ficha.titulo}`}>
    <div className="sugerir-head">
      <div>
        <div className="sugerir-title">🔎 {ficha.titulo}</div>
        <div className="sugerir-sub">{ficha.subtitulo}</div>
      </div>
      <button type="button" className="modelo-ficha-cerrar" onClick={onCerrar} aria-label="Cerrar ficha">
        ×
      </button>
    </div>

    {resultado.requiereIngeniero && (
      <div className="aviso warn" style={{ marginBottom: 10 }}>
        <span className="aviso-icon">⚠️</span>
        <div>
          El modelo tiene chequeos rojos. Esta ficha es orientativa; el ingeniero define la
          sección final.
        </div>
      </div>
    )}

    <dl className="modelo-ficha-filas">
      {ficha.filas.map(fila => (
        <div key={`${fila.etiqueta}-${fila.valor}`}>
          <dt>{fila.etiqueta}</dt>
          <dd>{fila.valor}</dd>
        </div>
      ))}
    </dl>

    <div className="modelo-ficha-regla">
      <b>Regla aplicada:</b> {ficha.regla}
    </div>

    <div className="modelo-acciones">
      <button
        type="button"
        className="btn-secondary"
        onClick={() => onAbrirCalculadora(ficha.calculadora)}
      >
        🧮 Abrir calculadora de {ficha.calculadoraLabel}
      </button>
    </div>

    <p className="form-hint" style={{ marginBottom: 0 }}>
      La calculadora abre con las medidas de este elemento y el contexto de esta casa.
      Allí puedes ajustar cantidad o acero; la flecha ← te devuelve al modelo para revisar
      el sistema completo.
    </p>
  </div>
);
