import React from 'react';
import { ENVOLVENTE } from '../engine/reglas/reglas';
import type { MuroCandidato } from '../engine/modelo/geometria';
import { SUELO_ETIQUETA, ZONA_ETIQUETA } from '../config/casa';
import type { BorradorCasa } from './modeloVista';
import { EditorMuros } from './EditorMuros';

interface Props {
  borrador: BorradorCasa;
  errores: string[];
  onCambio: (cambio: Partial<BorradorCasa>) => void;
  onEjemplo: () => void;
  onRestablecer: () => void;
  catalogo: MuroCandidato[];
}

const SUELOS: Array<{ valor: BorradorCasa['suelo']; etiqueta: string }> = [
  { valor: 'blando', etiqueta: SUELO_ETIQUETA.blando },
  { valor: 'intermedio', etiqueta: SUELO_ETIQUETA.intermedio },
  { valor: 'duro', etiqueta: SUELO_ETIQUETA.duro },
  { valor: 'manual', etiqueta: SUELO_ETIQUETA.manual },
];

const ZONAS = [1, 2, 3, 4] as const;

const FCS: Array<{ valor: BorradorCasa['fc']; etiqueta: string }> = [
  { valor: '175', etiqueta: "f'c 175 kg/cm²" },
  { valor: '210', etiqueta: "f'c 210 kg/cm² (usual)" },
  { valor: '245', etiqueta: "f'c 245 kg/cm²" },
  { valor: '280', etiqueta: "f'c 280 kg/cm²" },
];

/**
 * Tablero único del modelo. Escribe `DatosCasa` con textos intermedios para
 * que borrar un campo no lo convierta en cero; la página valida y recién ahí
 * actualiza el modelo.
 */
export const ModeloTablero: React.FC<Props> = ({
  borrador,
  errores,
  onCambio,
  onEjemplo,
  onRestablecer,
  catalogo,
}) => {
  const cambiarSistema = (sistema: BorradorCasa['sistema']): void => {
    if (sistema === borrador.sistema) return;
    // Al cambiar de sistema los tramos candidatos cambian; limpiamos la
    // selección de muros para no arrastrar IDs del sistema anterior.
    onCambio({ sistema, murosOmitidos: [], murosVanos: {} });
  };

  return (
  <div className="form-card modelo-tablero">
    {errores.length > 0 && (
      <div className="aviso bad modelo-validacion" role="alert">
        <span className="aviso-icon">⚠️</span>
        <div>
          <strong>Revisa estos datos antes de recalcular:</strong>
          <ul>
            {errores.map(error => <li key={error}>{error}</li>)}
          </ul>
        </div>
      </div>
    )}

    <div className="form-section-title">📐 Datos de la casa</div>

    <div className="campo">
      <label htmlFor="casa-nombre">Nombre de la casa <span className="unidad">(opcional)</span></label>
      <input
        id="casa-nombre"
        type="text"
        value={borrador.nombre}
        maxLength={40}
        placeholder="Mi casa"
        onChange={e => onCambio({ nombre: e.target.value })}
      />
    </div>

    <div className="campo">
      <label id="casa-pisos-label">¿Cuántos pisos?</label>
      <div className="btn-row" role="group" aria-labelledby="casa-pisos-label">
        {(['1', '2'] as const).map(piso => (
          <button
            key={piso}
            type="button"
            className={`aparejo-btn ${borrador.pisos === piso ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => onCambio({ pisos: piso })}
          >
            <span className="ap-label" style={{ fontSize: '0.78rem' }}>
              {piso} {piso === '1' ? 'piso' : 'pisos'}
            </span>
          </button>
        ))}
      </div>
      <div className="form-hint">Para 3–5 pisos, usa Edificio: solo metrado con planos.</div>
    </div>

    <div className="campo">
      <label id="casa-sistema-label">Sistema estructural</label>
      <div className="btn-row" role="group" aria-labelledby="casa-sistema-label">
        <button
          type="button"
          className={`aparejo-btn ${borrador.sistema === 'confinada' ? 'active' : ''}`}
          style={{ flex: 1 }}
          onClick={() => cambiarSistema('confinada')}
        >
          <span className="ap-label" style={{ fontSize: '0.74rem' }}>Albañilería confinada</span>
        </button>
        <button
          type="button"
          className={`aparejo-btn ${borrador.sistema === 'porticos' ? 'active' : ''}`}
          style={{ flex: 1 }}
          onClick={() => cambiarSistema('porticos')}
        >
          <span className="ap-label" style={{ fontSize: '0.74rem' }}>Pórticos</span>
        </button>
      </div>
      <div className="form-hint">
        Confinada es lo usual en una casa. En pórticos la app solo da una referencia y siempre pide ingeniero.
      </div>
    </div>

    <div className="form-grid-2">
      <div className="campo">
        <label htmlFor="casa-largo">Largo en X <span className="unidad">(m)</span></label>
        <input
          id="casa-largo"
          type="number"
          inputMode="decimal"
          min="0.1"
          step="0.1"
          value={borrador.largo}
          onChange={e => onCambio({ largo: e.target.value })}
        />
      </div>
      <div className="campo">
        <label htmlFor="casa-ancho">Ancho en Y <span className="unidad">(m)</span></label>
        <input
          id="casa-ancho"
          type="number"
          inputMode="decimal"
          min="0.1"
          step="0.1"
          value={borrador.ancho}
          onChange={e => onCambio({ ancho: e.target.value })}
        />
      </div>
      <div className="campo">
        <label htmlFor="casa-panos-x">Paños en X</label>
        <input
          id="casa-panos-x"
          type="number"
          inputMode="numeric"
          min="1"
          max={ENVOLVENTE.panosMaximos}
          step="1"
          value={borrador.nPanosX}
          onChange={e => onCambio({ nPanosX: e.target.value })}
        />
      </div>
      <div className="campo">
        <label htmlFor="casa-panos-y">Paños en Y</label>
        <input
          id="casa-panos-y"
          type="number"
          inputMode="numeric"
          min="1"
          max={ENVOLVENTE.panosMaximos}
          step="1"
          value={borrador.nPanosY}
          onChange={e => onCambio({ nPanosY: e.target.value })}
        />
      </div>
    </div>

    <div className="campo">
      <label htmlFor="casa-altura">Altura entre pisos <span className="unidad">(m)</span></label>
      <input
        id="casa-altura"
        type="number"
        inputMode="decimal"
        min={ENVOLVENTE.alturaPisoMinima}
        max={ENVOLVENTE.alturaPisoMaxima}
        step="0.05"
        value={borrador.alturaPiso}
        onChange={e => onCambio({ alturaPiso: e.target.value })}
      />
      <div className="form-hint">
        De piso terminado a piso terminado. Rango {ENVOLVENTE.alturaPisoMinima}–{ENVOLVENTE.alturaPisoMaxima} m.
        Los paños se reparten iguales.
      </div>
    </div>

    <div className="form-section-title" style={{ marginTop: 18 }}>🧱 Muros, vanos y azotea</div>

    <EditorMuros
      catalogo={catalogo}
      omitidos={borrador.murosOmitidos}
      vanos={borrador.murosVanos}
      sistema={borrador.sistema}
      onCambio={cambio => onCambio({
        ...(cambio.omitidos !== undefined ? { murosOmitidos: cambio.omitidos } : {}),
        ...(cambio.vanos !== undefined ? { murosVanos: cambio.vanos } : {}),
      })}
    />

    <label className="modelo-check">
      <input
        type="checkbox"
        checked={borrador.azoteaTransitable}
        onChange={e => onCambio({ azoteaTransitable: e.target.checked })}
      />
      <span>
        Azotea transitable o terraza
        <small>
          Sube la sobrecarga de la losa de azotea de 100 a 200 kg/m² (RNE E.020)
          y agrega una alerta para revisar accesos, parapetos, impermeabilización
          y refuerzo. El modelo no diseña esos elementos.
        </small>
      </span>
    </label>

    <label className="modelo-check">
      <input
        type="checkbox"
        checked={borrador.escalera}
        onChange={e => onCambio({ escalera: e.target.checked })}
      />
      <span>
        Incluir escalera en el primer paño
        <small>
          Se predimensiona y su incremento de carga se suma al balance global
          sobre la losa ya contada, en el paño P-1-1.
        </small>
      </span>
    </label>

    <div className="form-section-title" style={{ marginTop: 18 }}>🌱 Suelo y sismo</div>

    <div className="campo">
      <label htmlFor="casa-suelo">Tipo de suelo</label>
      <select
        id="casa-suelo"
        value={borrador.suelo}
        onChange={e => onCambio({ suelo: e.target.value as BorradorCasa['suelo'] })}
      >
        {SUELOS.map(opcion => (
          <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
        ))}
      </select>
      <div className="form-hint">
        Si no tienes estudio de mecánica de suelos, usa el valor más conservador que conozcas.
      </div>
    </div>

    {borrador.suelo === 'manual' && (
      <div className="campo">
        <label htmlFor="casa-pa">Presión admisible q_adm <span className="unidad">(kg/cm²)</span></label>
        <input
          id="casa-pa"
          type="number"
          inputMode="decimal"
          min="0.1"
          step="0.05"
          value={borrador.pa}
          onChange={e => onCambio({ pa: e.target.value })}
        />
        <div className="form-hint">Dato del estudio de suelos. Si no lo tienes, no uses “manual”.</div>
      </div>
    )}

    <div className="campo">
      <label htmlFor="casa-zona">Zona sísmica</label>
      <select
        id="casa-zona"
        value={borrador.zonaSismica}
        onChange={e => onCambio({ zonaSismica: e.target.value as BorradorCasa['zonaSismica'] })}
      >
        {ZONAS.map(zona => (
          <option key={zona} value={String(zona)}>{ZONA_ETIQUETA[zona]}</option>
        ))}
      </select>
      <div className="form-hint">
        Según la zonificación del RNE E.030. Si no la sabes, elige la más alta que conozcas
        para tu distrito (más conservador). La app no hace análisis sísmico.
      </div>
    </div>

    <div className="campo">
      <label htmlFor="casa-fc">Resistencia del concreto</label>
      <select
        id="casa-fc"
        value={borrador.fc}
        onChange={e => onCambio({ fc: e.target.value as BorradorCasa['fc'] })}
      >
        {FCS.map(opcion => (
          <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
        ))}
      </select>
    </div>

    <div className="modelo-acciones-tablero">
      <button type="button" className="btn-secondary" onClick={onEjemplo}>
        Ver ejemplo de 2 pisos
      </button>
      <button type="button" className="btn-secondary" onClick={onRestablecer}>
        Restablecer datos
      </button>
    </div>
  </div>
  );
};
