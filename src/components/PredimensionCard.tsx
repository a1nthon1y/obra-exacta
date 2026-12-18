import React from 'react';
import type { PredimensionVista } from './predimensionVista';
import { useModoEdificio } from '../store/modoEdificio';

/**
 * Tarjeta compartida de predimensionado: el usuario da 1–3 datos, recibe una
 * medida orientativa con su regla y supuestos, y decide si la aplica al
 * formulario. La app nunca calcula ni guarda sola: el flujo es precargar y
 * confirmar.
 */

interface Props {
  titulo: string;
  subtitulo: string;
  children: React.ReactNode;
  onSugerir: () => void;
  onAplicar: () => void;
  vista: PredimensionVista | null;
  error?: string;
  disabled?: boolean;
  aplicado?: boolean;
}

export const PredimensionCard: React.FC<Props> = ({
  titulo,
  subtitulo,
  children,
  onSugerir,
  onAplicar,
  vista,
  error,
  disabled,
  aplicado,
}) => {
  const { esEdificio } = useModoEdificio();
  // Seguro central: en Edificio 3–5 nunca se muestra “Sugiéreme la medida”.
  if (esEdificio) return null;

  return (
  <div className="sugerir-card">
    <div className="sugerir-head">
      <div>
        <div className="sugerir-title">{titulo}</div>
        <div className="sugerir-sub">{subtitulo}</div>
      </div>
      <span className="sugerir-beta">ORIENTATIVO</span>
    </div>

    {children}

    <button type="button" className="btn-primary" onClick={onSugerir} disabled={disabled}>
      Sugiéreme la medida
    </button>

    {error && (
      <div className="aviso bad" style={{ marginTop: 10 }}>
        <span className="aviso-icon">🔴</span>{error}
      </div>
    )}

    {vista && (
      <div className={`sugerir-resultado ${vista.requiereIngeniero || vista.aviso ? 'warn' : 'ok'}`}>
        <div className="sugerir-medida">
          {vista.requiereIngeniero ? 'Revisión de ingeniero' : vista.medida}
        </div>

        {!vista.requiereIngeniero && vista.detalle && (
          <div className="sugerir-fierro">{vista.detalle}</div>
        )}

        <p>{vista.requiereIngeniero ? vista.motivo : vista.regla}</p>

        {!vista.requiereIngeniero && vista.aviso && <p className="sugerir-motivo">{vista.aviso}</p>}

        <details>
          <summary>¿Por qué y cuándo no aplica?</summary>
          <div className="sugerir-detalle">
            <strong>Regla usada</strong>
            <p>{vista.regla}</p>
            <strong>Supuestos</strong>
            <ul>{vista.supuestos.map((s, i) => <li key={i}>{s}</li>)}</ul>
            <strong>No aplica si</strong>
            <ul>{vista.noAplica.map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
        </details>

        {!vista.requiereIngeniero && (
          <>
            <div className="sugerir-nota">
              Revisa la medida y pulsa el botón para llevarla al formulario. No se calcula nada hasta que tú lo confirmes.
            </div>
            <button type="button" className="btn-secondary" style={{ marginTop: 8 }} onClick={onAplicar}>
              {aplicado ? '✓ Medidas aplicadas — revisa el formulario' : 'Usar estas medidas'}
            </button>
          </>
        )}
      </div>
    )}
  </div>
  );
};
