import React, { useState } from 'react';
import type { DatosCasa, MetradoModelo, ResultadoModelo } from '../engine/modelo';
import { totalizarObra } from '../store/totalizar';
import { textoIngeniero } from './modeloVista';

interface Props {
  datos: DatosCasa;
  resultado: ResultadoModelo;
  metrado: MetradoModelo;
  agregado: boolean;
  /** El borrador tiene errores: las cantidades mostradas son del último modelo válido. */
  desactualizado?: boolean;
  onAgregar: () => void;
  onVerObra: () => void;
  onDescargarPdf: () => void;
}

/**
 * Metrado de materiales que sale del modelo estructural (F3).
 *
 * Muestra las partidas por familia, los supuestos que el modelo no puede
 * deducir y las acciones para llevarlo a Mi obra o descargarlo en PDF.
 * No calcula nada aquí: recibe el metrado ya resuelto por el motor.
 */
export const ModeloMetrado: React.FC<Props> = ({
  datos,
  resultado,
  metrado,
  agregado,
  desactualizado = false,
  onAgregar,
  onVerObra,
  onDescargarPdf,
}) => {
  const consolidado = totalizarObra(metrado.partidas, {});
  const [copiado, setCopiado] = useState(false);
  const [avisoCopia, setAvisoCopia] = useState('');

  async function copiarParaIngeniero() {
    try {
      await navigator.clipboard.writeText(textoIngeniero(datos, resultado));
      setCopiado(true);
      setAvisoCopia('Datos copiados. Pégalos en tu chat o correo para el ingeniero.');
      window.setTimeout(() => setAvisoCopia(''), 3000);
    } catch {
      setCopiado(false);
      setAvisoCopia('No se pudo copiar. Comparte una captura o descarga el PDF orientativo.');
    }
  }

  return (
    <div className="sugerir-card modelo-metrado">
      <div className="sugerir-head">
        <div>
          <div className="sugerir-title">🧱 Metrado que sale del modelo</div>
          <div className="sugerir-sub">
            {datos.nombre} · {resultado.cargas.areaConstruida.toFixed(1)} m² construidos ·
            {' '}{metrado.partidas.length} partida(s)
          </div>
        </div>
        <span className={`sugerir-beta ${resultado.requiereIngeniero ? 'modelo-beta-bad' : ''}`}>
          {resultado.requiereIngeniero ? 'REQUIERE INGENIERO' : 'ORIENTATIVO'}
        </span>
      </div>

      <p className="form-hint" style={{ marginTop: 0, lineHeight: 1.55 }}>
        Las cantidades se derivan de la misma losa, vigas, columnas, muros y cimentación
        del plano. Se suman antes de redondear y se convierten en la lista de compra de Mi obra.
      </p>

      {desactualizado && (
        <div className="aviso warn" style={{ marginBottom: 12 }} role="status">
          <span className="aviso-icon">⏳</span>
          <div>
            <strong>Metrado del último modelo válido.</strong>
            <div style={{ marginTop: 4 }}>
              Hay datos pendientes en el tablero. Corrígelos para poder actualizar Mi obra o
              descargar el PDF con las cantidades nuevas.
            </div>
          </div>
        </div>
      )}

      {resultado.requiereIngeniero && (
        <div className="aviso bad" style={{ marginBottom: 12 }}>
          <span className="aviso-icon">⚠️</span>
          <div>
            <strong>Este metrado es solo una estimación.</strong>
            <div style={{ marginTop: 4 }}>
              El modelo tiene chequeos rojos. Llévalo a un ingeniero antes de comprar materiales.
            </div>
          </div>
        </div>
      )}

      {metrado.errores.length > 0 && (
        <div className="aviso bad" style={{ marginBottom: 12 }}>
          <span className="aviso-icon">🔴</span>
          <div>
            <strong>Algunos elementos no se pudieron medir.</strong>
            <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
              {metrado.errores.slice(0, 4).map((error, indice) => (
                <li key={`${indice}-${error}`}>{error}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="modelo-metrado-resumen">
        <div>
          <b>{consolidado.lineas.length}</b>
          <span>materiales distintos</span>
        </div>
        <div>
          <b>{metrado.partidas.length}</b>
          <span>partidas del modelo</span>
        </div>
        <div>
          <b>{resultado.cargas.areaConstruida.toFixed(0)}</b>
          <span>m² construidos</span>
        </div>
      </div>

      <div className="modelo-metrado-lista">
        {metrado.partidas.map((partida, indice) => {
          const lineas = totalizarObra([partida], {}).lineas;
          return (
            <details
              key={partida.id}
              className="modelo-metrado-partida"
              open={indice === 0}
            >
              <summary>
                <span className="mmp-titulo">{partida.titulo}</span>
                <span className="mmp-detalle">{partida.detalle}</span>
              </summary>
              <ul>
                {lineas.map(linea => (
                  <li key={`${partida.id}-${linea.id}`}>
                    <span>{linea.nombre}</span>
                    <b>{linea.cantidad} {linea.unidad}</b>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>

      <div className="modelo-nota-final">
        Cantidades de compra redondeadas a la presentación del catálogo. La suma exacta se
        calcula al consolidar Mi obra, después de juntar todas las partidas.
      </div>

      <details className="modelo-detalle">
        <summary>Supuestos del metrado y qué no incluye</summary>
        <ul className="modelo-metrado-supuestos">
          {metrado.supuestos.map(supuesto => <li key={supuesto}>{supuesto}</li>)}
        </ul>
        <div className="modelo-reglas" style={{ marginTop: 10 }}>
          <strong>Reglas del modelo · versión {metrado.reglasVersion}</strong>
          <ul>
            {metrado.avisos.map(aviso => <li key={aviso}>{aviso}</li>)}
          </ul>
        </div>
      </details>

      <div className="modelo-acciones">
        {resultado.requiereIngeniero && (
          <button type="button" className="btn-primary" onClick={copiarParaIngeniero}>
            {copiado ? '✅ Datos copiados' : '📋 Copiar datos para mi ingeniero'}
          </button>
        )}
        <button
          type="button"
          className={resultado.requiereIngeniero ? 'btn-secondary' : 'btn-primary'}
          onClick={onAgregar}
          disabled={desactualizado}
        >
          {resultado.requiereIngeniero
            ? (agregado ? '✅ Actualizar estimación en Mi obra' : '➕ Agregar estimación a Mi obra')
            : (agregado ? '✅ Actualizar metrado en Mi obra' : '➕ Agregar metrado a Mi obra')}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={onDescargarPdf}
          disabled={desactualizado}
        >
          📄 {resultado.requiereIngeniero ? 'PDF orientativo con supuestos' : 'Descargar PDF con supuestos'}
        </button>
        {agregado && (
          <button type="button" className="btn-secondary" onClick={onVerObra}>
            🗂️ Ver en Mi obra
          </button>
        )}
      </div>

      {avisoCopia && (
        <div className={`aviso ${copiado ? 'ok' : 'warn'}`} style={{ marginTop: 10 }} role="status">
          <span className="aviso-icon">{copiado ? '✅' : '⚠️'}</span>
          <div>{avisoCopia}</div>
        </div>
      )}

      {agregado && (
        <div className="aviso ok" style={{ marginTop: 10 }} role="status">
          <span className="aviso-icon">✅</span>
          <div>
            {resultado.requiereIngeniero ? 'Estimación agregada a Mi obra.' : 'Metrado agregado a Mi obra.'}
            {' '}Si cambias el modelo, vuelve a tocar el botón para actualizar las partidas del
            modelo sin duplicarlas.
          </div>
        </div>
      )}

      <p className="aviso-legal">
        Metrado orientativo de materiales. No incluye acabados, instalaciones ni movimiento de
        tierras adicional. Las medidas estructurales debe validarlas un ingeniero colegiado.
      </p>
    </div>
  );
};
