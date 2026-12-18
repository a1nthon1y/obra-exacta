import React, { useMemo, useState } from 'react';
import { ENVOLVENTE } from '../engine/reglas/reglas';
import { SUELO_ETIQUETA, ZONA_ETIQUETA } from '../config/casa';
import type { DatosCasa } from '../engine/modelo';
import type { MuroCandidato } from '../engine/modelo/geometria';
import {
  aBorrador,
  catalogoMurosDesdeBorrador,
  desdeBorrador,
} from '../components/modeloVista';
import type { BorradorCasa } from '../components/modeloVista';
import { EditorMuros } from '../components/EditorMuros';

interface Props {
  casaInicial: DatosCasa;
  onComplete: (datos: DatosCasa) => void;
  onCancel: () => void;
  onAbrirTablero: (datos?: DatosCasa, borrador?: BorradorCasa) => void;
}

const PASOS = ['Tu casa', 'Las medidas', 'Muros y azotea', 'Suelo y material'] as const;

const SUELOS: Array<{ valor: BorradorCasa['suelo']; etiqueta: string }> = [
  { valor: 'blando', etiqueta: SUELO_ETIQUETA.blando },
  { valor: 'intermedio', etiqueta: SUELO_ETIQUETA.intermedio },
  { valor: 'duro', etiqueta: SUELO_ETIQUETA.duro },
  { valor: 'manual', etiqueta: SUELO_ETIQUETA.manual },
];

const FCS: Array<{ valor: BorradorCasa['fc']; etiqueta: string }> = [
  { valor: '175', etiqueta: "f'c 175 kg/cm²" },
  { valor: '210', etiqueta: "f'c 210 kg/cm² (usual)" },
  { valor: '245', etiqueta: "f'c 245 kg/cm²" },
  { valor: '280', etiqueta: "f'c 280 kg/cm²" },
];

/**
 * Entrada rápida “Predimensiona mi casa” (F4).
 *
 * Hace solo las preguntas que cambian el modelo en cuatro pasos: casa,
 * medidas, muros/azotea y suelo/material. Al terminar escribe `casa` y abre el
 * tablero completo, donde se pueden afinar los mismos datos.
 */
export const ModeloWizard: React.FC<Props> = ({
  casaInicial,
  onComplete,
  onCancel,
  onAbrirTablero,
}) => {
  const [paso, setPaso] = useState(0);
  const [borrador, setBorrador] = useState<BorradorCasa>(() => aBorrador(casaInicial));
  const parseo = useMemo(() => desdeBorrador(borrador), [borrador]);
  // El catálogo sale de la geometría base, aunque un vano o un dato de suelo
  // estén pendientes: así el editor sigue visible para corregirlos.
  const catalogo = useMemo<MuroCandidato[]>(
    () => catalogoMurosDesdeBorrador(borrador),
    [borrador],
  );
  // Validación por paso: las medidas no se bloquean por un vano inválido de
  // otro paso, y los muros no se bloquean por un suelo manual sin q_adm.
  const sinSueloNiMuros: BorradorCasa = useMemo(() => ({
    ...borrador,
    suelo: 'intermedio',
    pa: '',
    zonaSismica: '2',
    fc: '210',
    murosOmitidos: [],
    murosVanos: {},
  }), [borrador]);
  const sinSuelo: BorradorCasa = useMemo(() => ({
    ...borrador,
    suelo: 'intermedio',
    pa: '',
    zonaSismica: '2',
    fc: '210',
  }), [borrador]);
  const parseoSinMuros = useMemo(() => desdeBorrador(sinSueloNiMuros), [sinSueloNiMuros]);
  const parseoSinSuelo = useMemo(() => desdeBorrador(sinSuelo), [sinSuelo]);
  const medidasValidas = parseoSinMuros.datos !== undefined;
  const murosValidos = parseoSinSuelo.datos !== undefined;
  const pasoValido = paso === 0
    ? true
    : paso === 1
      ? medidasValidas
      : paso === 2
        ? murosValidos
        : parseo.datos !== undefined;
  // Cada paso muestra solo los errores que le corresponden; los de suelo o
  // muros no aparecen antes de tiempo en pasos anteriores.
  const erroresVisibles = paso === 0
    ? []
    : paso === 1
      ? parseoSinMuros.errores
      : paso === 2
        ? parseoSinSuelo.errores
        : parseo.errores;

  function cambiar(cambio: Partial<BorradorCasa>) {
    setBorrador(actual => {
      const cambiaSistema = cambio.sistema !== undefined && cambio.sistema !== actual.sistema;
      const cambiaPanos = (cambio.nPanosX !== undefined && cambio.nPanosX !== actual.nPanosX)
        || (cambio.nPanosY !== undefined && cambio.nPanosY !== actual.nPanosY);
      return {
        ...actual,
        ...cambio,
        ...(cambiaSistema || cambiaPanos ? { murosOmitidos: [], murosVanos: {} } : {}),
      };
    });
  }

  function terminar() {
    if (!parseo.datos) return;
    onComplete({ ...parseo.datos, nombre: parseo.datos.nombre.trim() || 'Mi casa' });
  }

  const idsCatalogo = new Set(catalogo.map(c => c.vigaId));
  const omitidosActivos = borrador.murosOmitidos.filter(id => idsCatalogo.has(id)).length;
  const activos = Math.max(0, catalogo.length - omitidosActivos);

  return (
    <div className="page modelo-wizard">
      <div className="calc-header">
        <button className="btn-back" onClick={onCancel} aria-label="Volver al inicio">←</button>
        <div>
          <div className="calc-title">🏡 Predimensiona mi casa</div>
          <div className="form-hint" style={{ marginTop: 2 }}>
            Cuatro pasos rápidos. Después puedes afinar todo en el tablero.
          </div>
        </div>
      </div>

      <div className="sugerir-card modelo-wizard-card">
        <div className="modelo-wizard-paso-actual" aria-live="polite">
          Paso {paso + 1} de {PASOS.length} · {PASOS[paso]}
        </div>
        <div
          className="modelo-wizard-progreso"
          role="group"
          aria-label={`Paso ${paso + 1} de ${PASOS.length}`}
        >
          {PASOS.map((nombre, indice) => (
            <div
              key={nombre}
              className={`modelo-wizard-paso ${indice === paso ? 'activo' : ''} ${indice < paso ? 'completo' : ''}`}
              aria-current={indice === paso ? 'step' : undefined}
            >
              <span>{indice < paso ? '✓' : indice + 1}</span>
              <b>{nombre}</b>
            </div>
          ))}
        </div>

        {paso === 0 && (
          <div>
            <div className="form-section-title">1. Cuéntanos de tu casa</div>

            <div className="campo">
              <label htmlFor="wiz-nombre">Nombre <span className="unidad">(opcional)</span></label>
              <input
                id="wiz-nombre"
                type="text"
                value={borrador.nombre}
                maxLength={40}
                placeholder="Mi casa"
                onChange={e => cambiar({ nombre: e.target.value })}
              />
            </div>

            <div className="campo">
              <label id="wiz-pisos-label">¿Cuántos pisos?</label>
              <div className="btn-row" role="group" aria-labelledby="wiz-pisos-label">
                {(['1', '2'] as const).map(piso => (
                  <button
                    key={piso}
                    type="button"
                    className={`aparejo-btn ${borrador.pisos === piso ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => cambiar({ pisos: piso })}
                  >
                    <span className="ap-label" style={{ fontSize: '0.78rem' }}>
                      {piso} {piso === '1' ? 'piso' : 'pisos'}
                    </span>
                  </button>
                ))}
              </div>
              <div className="form-hint">Para 3 a 5 pisos, usa Edificio: solo metrado con planos.</div>
            </div>

            <div className="campo">
              <label id="wiz-sistema-label">Sistema estructural</label>
              <div className="btn-row" role="group" aria-labelledby="wiz-sistema-label">
                <button
                  type="button"
                  className={`aparejo-btn ${borrador.sistema === 'confinada' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => cambiar({ sistema: 'confinada' })}
                >
                  <span className="ap-label" style={{ fontSize: '0.74rem' }}>Albañilería confinada</span>
                </button>
                <button
                  type="button"
                  className={`aparejo-btn ${borrador.sistema === 'porticos' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => cambiar({ sistema: 'porticos' })}
                >
                  <span className="ap-label" style={{ fontSize: '0.74rem' }}>Pórticos</span>
                </button>
              </div>
              <div className="form-hint">
                Confinada es lo usual en una casa. En pórticos el modelo siempre pide ingeniero.
              </div>
            </div>
          </div>
        )}

        {paso === 1 && (
          <div>
            <div className="form-section-title">2. La planta de tu casa</div>

            <div className="form-grid-2">
              <div className="campo">
                <label htmlFor="wiz-largo">Largo en X <span className="unidad">(m)</span></label>
                <input
                  id="wiz-largo"
                  type="number"
                  inputMode="decimal"
                  min="0.1"
                  step="0.1"
                  value={borrador.largo}
                  onChange={e => cambiar({ largo: e.target.value })}
                />
              </div>
              <div className="campo">
                <label htmlFor="wiz-ancho">Ancho en Y <span className="unidad">(m)</span></label>
                <input
                  id="wiz-ancho"
                  type="number"
                  inputMode="decimal"
                  min="0.1"
                  step="0.1"
                  value={borrador.ancho}
                  onChange={e => cambiar({ ancho: e.target.value })}
                />
              </div>
              <div className="campo">
                <label htmlFor="wiz-panos-x">Paños en X</label>
                <input
                  id="wiz-panos-x"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={ENVOLVENTE.panosMaximos}
                  step="1"
                  value={borrador.nPanosX}
                  onChange={e => cambiar({ nPanosX: e.target.value })}
                />
              </div>
              <div className="campo">
                <label htmlFor="wiz-panos-y">Paños en Y</label>
                <input
                  id="wiz-panos-y"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={ENVOLVENTE.panosMaximos}
                  step="1"
                  value={borrador.nPanosY}
                  onChange={e => cambiar({ nPanosY: e.target.value })}
                />
              </div>
            </div>
            <div className="form-hint" style={{ marginTop: 8 }}>
              Los paños son los espacios entre ejes: 2 en X y 2 en Y dividen la planta en 4 paños iguales.
            </div>

            <div className="campo">
              <label htmlFor="wiz-altura">Altura entre pisos <span className="unidad">(m)</span></label>
              <input
                id="wiz-altura"
                type="number"
                inputMode="decimal"
                min={ENVOLVENTE.alturaPisoMinima}
                max={ENVOLVENTE.alturaPisoMaxima}
                step="0.05"
                value={borrador.alturaPiso}
                onChange={e => cambiar({ alturaPiso: e.target.value })}
              />
              <div className="form-hint">
                De piso terminado a piso terminado. Rango {ENVOLVENTE.alturaPisoMinima}–{ENVOLVENTE.alturaPisoMaxima} m.
              </div>
            </div>
          </div>
        )}

        {paso === 2 && (
          <div>
            <div className="form-section-title">3. Muros, vanos y azotea</div>

            <EditorMuros
              catalogo={catalogo}
              omitidos={borrador.murosOmitidos}
              vanos={borrador.murosVanos}
              sistema={borrador.sistema}
              onCambio={cambio => cambiar({
                ...(cambio.omitidos !== undefined ? { murosOmitidos: cambio.omitidos } : {}),
                ...(cambio.vanos !== undefined ? { murosVanos: cambio.vanos } : {}),
              })}
            />

            <label className="modelo-check">
              <input
                type="checkbox"
                checked={borrador.azoteaTransitable}
                onChange={e => cambiar({ azoteaTransitable: e.target.checked })}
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
                onChange={e => cambiar({ escalera: e.target.checked })}
              />
              <span>
                Incluir escalera en el primer paño
                <small>
                  Se predimensiona y su incremento de carga se suma al balance global
                  sobre la losa ya contada, en el paño P-1-1.
                </small>
              </span>
            </label>
          </div>
        )}

        {paso === 3 && (
          <div>
            <div className="form-section-title">4. Suelo y material</div>

            <div className="campo">
              <label htmlFor="wiz-suelo">Tipo de suelo</label>
              <select
                id="wiz-suelo"
                value={borrador.suelo}
                onChange={e => cambiar({ suelo: e.target.value as BorradorCasa['suelo'] })}
              >
                {SUELOS.map(opcion => (
                  <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
                ))}
              </select>
              <div className="form-hint">
                Si no tienes estudio de mecánica de suelos, usa el valor más conservador que conozcas.
                Con suelo manual se asume perfil E.030 S3 conservador para densidad de muros.
              </div>
            </div>

            {borrador.suelo === 'manual' && (
              <div className="campo">
                <label htmlFor="wiz-pa">Presión admisible q_adm <span className="unidad">(kg/cm²)</span></label>
                <input
                  id="wiz-pa"
                  type="number"
                  inputMode="decimal"
                  min="0.1"
                  step="0.05"
                  value={borrador.pa}
                  onChange={e => cambiar({ pa: e.target.value })}
                />
                <div className="form-hint">Dato del estudio de suelos. Si no lo tienes, no uses “manual”.</div>
              </div>
            )}

            <div className="form-grid-2">
              <div className="campo">
                <label htmlFor="wiz-zona">Zona sísmica</label>
                <select
                  id="wiz-zona"
                  value={borrador.zonaSismica}
                  onChange={e => cambiar({ zonaSismica: e.target.value as BorradorCasa['zonaSismica'] })}
                >
                  {([1, 2, 3, 4] as const).map(zona => (
                    <option key={zona} value={String(zona)}>{ZONA_ETIQUETA[zona]}</option>
                  ))}
                </select>
              </div>
              <div className="campo">
                <label htmlFor="wiz-fc">Resistencia del concreto</label>
                <select
                  id="wiz-fc"
                  value={borrador.fc}
                  onChange={e => cambiar({ fc: e.target.value as BorradorCasa['fc'] })}
                >
                  {FCS.map(opcion => (
                    <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-hint" style={{ marginTop: 8 }}>
              Si no sabes tu zona sísmica, elige la más alta que conozcas para tu distrito
              (más conservador). La app no hace análisis sísmico.
            </div>

            {parseo.datos && (
              <div className="modelo-wizard-resumen">
                <b>Listo:</b> {parseo.datos.nombre.trim() || 'Mi casa'} · {parseo.datos.pisos} piso(s) ·{' '}
                {parseo.datos.largo} × {parseo.datos.ancho} m ·{' '}
                {parseo.datos.nPanosX}×{parseo.datos.nPanosY} paños ·{' '}
                {parseo.datos.sistema === 'confinada' ? 'albañilería confinada' : 'pórticos'} ·{' '}
                {activos}/{catalogo.length} muros activos ·{' '}
                azotea {parseo.datos.azoteaTransitable ? 'transitable' : 'no transitable'}
                {parseo.datos.escalera ? ' · con escalera' : ''}.
              </div>
            )}
          </div>
        )}

        {erroresVisibles.length > 0 && (
          <div className="aviso bad modelo-validacion" role="alert">
            <span className="aviso-icon">⚠️</span>
            <div>
              <strong>Revisa estos datos:</strong>
              <ul>
                {erroresVisibles.map(error => <li key={error}>{error}</li>)}
              </ul>
            </div>
          </div>
        )}

        <div className="modelo-wizard-acciones">
          <button
            type="button"
            className="btn-secondary"
            onClick={paso === 0 ? onCancel : () => setPaso(paso - 1)}
          >
            {paso === 0 ? 'Cancelar' : '← Atrás'}
          </button>
          {paso < PASOS.length - 1 ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => setPaso(paso + 1)}
              disabled={!pasoValido}
              aria-describedby={!pasoValido ? 'wiz-bloqueo' : undefined}
            >
              Continuar →
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={terminar}
              disabled={!pasoValido}
              aria-describedby={!pasoValido ? 'wiz-bloqueo' : undefined}
            >
              Ver mi modelo →
            </button>
          )}
        </div>

        {!pasoValido && (
          <div id="wiz-bloqueo" className="modelo-wizard-bloqueo" role="status">
            Completa o corrige los datos de este paso para continuar.
          </div>
        )}

        <button
          type="button"
          className="modelo-wizard-saltar"
          onClick={() => onAbrirTablero(parseo.datos, borrador)}
        >
          Prefiero llenar el tablero completo
        </button>
      </div>
    </div>
  );
};
