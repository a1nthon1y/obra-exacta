import React from 'react';
import type { PrecargaCalculadora } from '../engine/modelo/precarga';

interface Props {
  precarga?: PrecargaCalculadora;
}

/**
 * Aviso corto en las calculadoras cuando el formulario se abrió desde un
 * elemento del modelo. Recuerda que la flecha ← vuelve a la casa.
 */
export const PrecargaAviso: React.FC<Props> = ({ precarga }) => {
  if (!precarga) return null;
  return (
    <div className="aviso ok modelo-precarga" role="status">
      <span className="aviso-icon">📋</span>
      <div>
        <strong>Datos cargados desde el modelo.</strong>
        <div style={{ marginTop: 3 }}>
          {precarga.etiqueta}. La flecha ← te devuelve al modelo de tu casa.
        </div>
      </div>
    </div>
  );
};
