import React, { useState } from 'react';
import type {
  DatosCasa,
  EstadoChequeo,
  ModeloEstructural,
  ResultadoModelo,
} from '../engine/modelo';
import { contarChequeos, filasResumen, textoIngeniero } from './modeloVista';

interface Props {
  datos: DatosCasa;
  modelo: ModeloEstructural;
  resultado: ResultadoModelo;
  onIrCalculadoras: () => void;
  onAbrirEdificio: () => void;
}

const ETIQUETA_ESTADO: Record<EstadoChequeo, string> = {
  ok: 'Correcto',
  warn: 'Aviso',
  bad: 'Bloqueante',
  info: 'Informativo',
};

function claseChequeo(estado: EstadoChequeo): string {
  if (estado === 'bad') return 'bad';
  if (estado === 'warn') return 'warn';
  if (estado === 'info') return 'info';
  return 'ok';
}

/**
 * Resumen accionable del modelo: medidas, cargas, chequeos y texto listo para
 * llevar a un ingeniero. No oculta las alertas: si el motor pide ingeniero,
 * el primer botón es copiar los datos, no comprar material.
 */
export const ModeloResumen: React.FC<Props> = ({
  datos,
  modelo,
  resultado,
  onIrCalculadoras,
  onAbrirEdificio,
}) => {
  const [avisoCopia, setAvisoCopia] = useState('');
  const [copiado, setCopiado] = useState(false);

  const filas = filasResumen(resultado, datos);
  const conteo = contarChequeos(resultado.chequeos);
  const alertas = resultado.chequeos.filter(c => c.estado === 'bad' || c.estado === 'warn');
  const reglas = [...new Set([
    ...resultado.losas.map(l => l.regla),
    ...resultado.vigas.map(v => v.regla),
    ...resultado.columnas.map(c => c.regla),
    ...resultado.muros.map(m => m.regla),
    ...resultado.cimientos.map(c => c.regla),
    ...(resultado.escalera ? [resultado.escalera.regla] : []),
  ])];
  const cargas = resultado.cargas;
  const servicio = Math.max(cargas.cargaServicioTotal, 1);
  const desglose = [
    { label: 'Losa muerta (E.020 + acabados + tabiques)', valor: cargas.cargaLosaMuerta },
    { label: 'Losa viva', valor: cargas.cargaLosaViva },
    { label: 'Vigas', valor: cargas.cargaVigas },
    { label: 'Muros (longitud neta)', valor: cargas.cargaMuros },
    { label: 'Columnas', valor: cargas.cargaColumnas },
    { label: 'Escalera muerta (incremento)', valor: cargas.cargaEscaleraMuerta },
    { label: 'Escalera viva (incremento)', valor: cargas.cargaEscaleraViva },
  ];
  const cargaMuerta = cargas.cargaLosaMuerta + cargas.cargaVigas + cargas.cargaMuros
    + cargas.cargaColumnas + cargas.cargaEscaleraMuerta;
  const cargaVivaTotal = cargas.cargaLosaViva + cargas.cargaEscaleraViva;

  async function copiarParaIngeniero() {
    const texto = textoIngeniero(datos, resultado);
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setAvisoCopia('Datos copiados. Pégalos en tu chat o correo para el ingeniero.');
      window.setTimeout(() => setAvisoCopia(''), 3000);
    } catch {
      setCopiado(false);
      setAvisoCopia('No se pudo copiar. Usa el botón de WhatsApp o comparte una captura.');
    }
  }

  function compartirWhatsApp() {
    const texto = encodeURIComponent(textoIngeniero(datos, resultado));
    window.open(`https://wa.me/?text=${texto}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="sugerir-card">
      <div className="sugerir-head">
        <div>
          <div className="sugerir-title">📋 Lo que sale del modelo</div>
          <div className="sugerir-sub">
            {datos.nombre} · {datos.pisos} piso(s) · {modelo.niveles.length} nivel(es) ·
            {' '}{modelo.planta.panos.length} paño(s)
          </div>
        </div>
        <span className={`sugerir-beta ${resultado.requiereIngeniero ? 'modelo-beta-bad' : ''}`}>
          {resultado.requiereIngeniero ? 'REQUIERE INGENIERO' : 'ORIENTATIVO'}
        </span>
      </div>

      {resultado.requiereIngeniero && (
        <div className="aviso bad" style={{ marginBottom: 12 }}>
          <span className="aviso-icon">⚠️</span>
          <div>
            <strong>Este modelo no se puede usar para construir todavía.</strong>
            <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
              {resultado.motivos.slice(0, 4).map((motivo, indice) => (
                <li key={`${indice}-${motivo}`}>{motivo}</li>
              ))}
            </ul>
            {resultado.motivos.length > 4 && (
              <div style={{ marginTop: 4 }}>Hay {resultado.motivos.length - 4} motivo(s) más en los chequeos.</div>
            )}
          </div>
        </div>
      )}

      <div className="resumen-grid">
        <div className="resumen-item">
          <div className="r-label">Área de planta</div>
          <div className="r-valor">{modelo.planta.area.toFixed(1)} <span className="r-unidad">m²</span></div>
        </div>
        <div className="resumen-item">
          <div className="r-label">Área construida</div>
          <div className="r-valor">{resultado.cargas.areaConstruida.toFixed(1)} <span className="r-unidad">m²</span></div>
        </div>
        <div className="resumen-item">
          <div className="r-label">Carga de servicio</div>
          <div className="r-valor">{(resultado.cargas.cargaServicioTotal / 1000).toFixed(1)} <span className="r-unidad">t</span></div>
        </div>
        <div className="resumen-item">
          <div className="r-label">Carga última estimada</div>
          <div className="r-valor">{(resultado.cargas.cargaUltimaTotal / 1000).toFixed(1)} <span className="r-unidad">t</span></div>
        </div>
      </div>

      <details className="modelo-detalle" style={{ marginTop: 10 }}>
        <summary>De dónde sale la carga</summary>
        <div className="modelo-desglose">
          {desglose.map(item => {
            const porcentaje = servicio > 0 ? (item.valor / servicio) * 100 : 0;
            return (
              <div className="modelo-desglose-fila" key={item.label}>
                <span>{item.label}</span>
                <span>{(item.valor / 1000).toFixed(1)} t</span>
                <div className="modelo-desglose-barra" aria-hidden="true">
                  <i style={{ width: `${Math.min(100, porcentaje)}%` }} />
                </div>
              </div>
            );
          })}
          <div className="modelo-desglose-fila total">
            <span>Carga muerta total</span>
            <span>{(cargaMuerta / 1000).toFixed(1)} t</span>
          </div>
          <div className="modelo-desglose-fila total">
            <span>Carga viva total</span>
            <span>{(cargaVivaTotal / 1000).toFixed(1)} t</span>
          </div>
          <div className="modelo-desglose-fila total">
            <span>Servicio (D + L)</span>
            <span>{(cargas.cargaServicioTotal / 1000).toFixed(1)} t</span>
          </div>
          <div className="modelo-desglose-fila total">
            <span>Última (1.4 D + 1.7 L)</span>
            <span>{(cargas.cargaUltimaTotal / 1000).toFixed(1)} t</span>
          </div>
        </div>
        <div className="form-hint" style={{ marginTop: 8 }}>
          La losa muerta usa E.020 Anexo 1 e incluye los bloques de aligeramiento, no solo el
          concreto. La escalera se suma como incremento sobre la losa del primer paño (losa
          inclinada + escalones menos el peso propio ya contado, más sobrecarga E.020) y sí entra
          al balance global. Si marcaste azotea transitable, su losa usa 200 kg/m²; el modelo no
          diseña accesos, parapetos, impermeabilización ni refuerzo.
        </div>
      </details>

      <div className="form-section-title" style={{ marginTop: 16 }}>Medidas que salen del modelo</div>
      <div className="modelo-medidas">
        {filas.map(fila => (
          <div key={fila.id} className="modelo-medida">
            <span className="mm-label">{fila.label}</span>
            <span className="mm-valor">{fila.valor}</span>
            <span className="mm-cant">{fila.cantidad}</span>
          </div>
        ))}
      </div>

      <div className="form-section-title" style={{ marginTop: 16 }}>Revisión del modelo</div>
      <div className="modelo-chequeo-resumen">
        <span className="modelo-pill ok">{conteo.ok} OK</span>
        {conteo.warn > 0 && <span className="modelo-pill warn">{conteo.warn} aviso(s)</span>}
        {conteo.bad > 0 && <span className="modelo-pill bad">{conteo.bad} bloqueante(s)</span>}
        {conteo.info > 0 && <span className="modelo-pill info">{conteo.info} informativo(s)</span>}
      </div>

      {alertas.length > 0 ? (
        <div className="modelo-chequeo-lista">
          {alertas.slice(0, 6).map(chequeo => (
            <div key={chequeo.id} className={`modelo-chequeo ${claseChequeo(chequeo.estado)}`}>
              <span className="mc-dot" />
              <div>
                <strong>{chequeo.titulo}</strong>
                <div>{chequeo.detalle}</div>
                {chequeo.norma && <span className="mc-norma">{chequeo.norma}</span>}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="aviso ok">
          <span className="aviso-icon">✅</span>
          <div>
            Sin alertas rojas ni amarillas dentro de la envolvente. Igual requiere revisión profesional:
            las reglas están por validar.
          </div>
        </div>
      )}

      <details className="modelo-detalle">
        <summary>Ver los {resultado.chequeos.length} chequeos y las reglas aplicadas</summary>
        <div className="modelo-chequeo-lista modelo-chequeo-scroll" style={{ marginTop: 9 }}>
          {resultado.chequeos.map(chequeo => (
            <div key={chequeo.id} className={`modelo-chequeo ${claseChequeo(chequeo.estado)}`}>
              <span className="mc-dot" />
              <div>
                <strong>[{ETIQUETA_ESTADO[chequeo.estado]}] {chequeo.titulo}</strong>
                <div>{chequeo.detalle}</div>
                {chequeo.norma && <span className="mc-norma">{chequeo.norma}</span>}
              </div>
            </div>
          ))}
        </div>
        <div className="modelo-reglas">
          <strong>Reglas aplicadas · versión {resultado.reglasVersion}</strong>
          <ul>
            {reglas.map(regla => <li key={regla}>{regla}</li>)}
          </ul>
          <div className="modelo-nota-final">
            Todas las reglas están en estado “por validar”. La app no reemplaza un análisis estructural.
          </div>
        </div>
      </details>

      <div className="modelo-acciones">
        {resultado.requiereIngeniero ? (
          <>
            <button type="button" className="btn-primary" onClick={copiarParaIngeniero}>
              {copiado ? '✅ Datos copiados' : '📋 Copiar datos para mi ingeniero'}
            </button>
            <button type="button" className="btn-secondary" onClick={onIrCalculadoras}>
              🧱 Usar en calculadoras de materiales
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn-primary" onClick={onIrCalculadoras}>
              🧱 Llevar estas medidas a las calculadoras
            </button>
            <button type="button" className="btn-secondary" onClick={copiarParaIngeniero}>
              {copiado ? '✅ Datos copiados' : '📋 Copiar datos para mi ingeniero'}
            </button>
          </>
        )}
        <button type="button" className="btn-whatsapp" onClick={compartirWhatsApp}>
          📲 Compartir por WhatsApp
        </button>
      </div>

      {avisoCopia && <div className="modelo-nota-final" role="status">{avisoCopia}</div>}

      <div className="modelo-nota-final">
        ¿La casa tiene 3+ pisos, planta irregular o pórticos? <button
          type="button"
          className="btn-ejemplo"
          style={{ margin: 0, padding: '2px 8px', fontSize: '0.72rem' }}
          onClick={onAbrirEdificio}
        >
          Abrir Edificio
        </button>
        {' '}para revisar el alcance con un ingeniero.
      </div>

      <p className="aviso-legal">
        Predimensionado orientativo. No es un diseño estructural, no reemplaza planos firmados
        ni el estudio de mecánica de suelos. No compres acero ni concreto solo con esta pantalla.
      </p>
    </div>
  );
};
