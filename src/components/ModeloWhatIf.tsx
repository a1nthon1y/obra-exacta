import React, { useMemo, useState } from 'react';
import type { DatosCasa, ResultadoModelo } from '../engine/modelo';
import {
  escenariosDisponibles,
  ejecutarEscenario,
  medidasResultado,
} from '../engine/modelo/escenarios';
import type { MedidasResultado } from '../engine/modelo/escenarios';
import { textoIngeniero } from './modeloVista';

interface Props {
  datos: DatosCasa;
  resultado: ResultadoModelo;
}

type Tono = 'ok' | 'warn' | 'bad' | 'neutral';

interface FilaComparacion {
  etiqueta: string;
  actual: string;
  escenario: string;
  delta: 'sube' | 'baja' | 'igual' | '';
  tono?: Tono;
}

function delta(actual: number, escenario: number): 'sube' | 'baja' | 'igual' {
  if (Math.abs(escenario - actual) < 1e-6) return 'igual';
  return escenario > actual ? 'sube' : 'baja';
}

function flecha(valor: FilaComparacion['delta']): string {
  if (valor === 'sube') return ' ↑';
  if (valor === 'baja') return ' ↓';
  if (valor === 'igual') return ' =';
  return '';
}

function textoDensidad(medidas: MedidasResultado, sistema: DatosCasa['sistema']): string {
  if (sistema === 'porticos') return 'No aplica (pórticos)';
  return `${medidas.densidadMinPct.toFixed(2)} % (mín. ${medidas.densidadMinimaPct.toFixed(2)} %)`;
}

/**
 * Panel de escenarios comparativos. Reutiliza el motor real del modelo:
 * no inventa una segunda estructura, solo cambia un dato de entrada y muestra
 * qué medidas, cargas y avisos se mueven.
 */
export const ModeloWhatIf: React.FC<Props> = ({ datos, resultado }) => {
  const escenarios = useMemo(() => escenariosDisponibles(datos), [datos]);
  const [elegido, setElegido] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const activo = escenarios.find(e => e.id === elegido) ?? escenarios[0] ?? null;

  const base = useMemo(() => medidasResultado(resultado), [resultado]);
  const comparacion = useMemo(
    () => (activo ? ejecutarEscenario(datos, activo.cambios) : null),
    [datos, activo],
  );

  if (!activo || !comparacion) {
    return (
      <div className="sugerir-card modelo-whatif">
        <div className="sugerir-title">¿Qué cambia si…?</div>
        <div className="form-hint" style={{ marginTop: 6 }}>
          No hay escenarios disponibles para esta planta. Cambia las medidas o el sistema en el tablero.
        </div>
      </div>
    );
  }

  const filas: FilaComparacion[] = comparacion.ok
    ? [
        {
          etiqueta: 'Losa (mayor espesor)',
          actual: `${base.losaEspesorCm} cm`,
          escenario: `${comparacion.medidas.losaEspesorCm} cm`,
          delta: delta(base.losaEspesorCm, comparacion.medidas.losaEspesorCm),
        },
        {
          etiqueta: 'Viga (sección mayor)',
          actual: `${base.vigaSeccion} cm`,
          escenario: `${comparacion.medidas.vigaSeccion} cm`,
          delta: delta(base.vigaAreaCm2, comparacion.medidas.vigaAreaCm2),
        },
        {
          etiqueta: 'Columna (sección mayor)',
          actual: `${base.columnaSeccion} cm`,
          escenario: `${comparacion.medidas.columnaSeccion} cm`,
          delta: delta(base.columnaAreaCm2, comparacion.medidas.columnaAreaCm2),
        },
        {
          etiqueta: 'Cimiento (mayor ancho)',
          actual: `${base.cimientoAnchoM.toFixed(2)} m`,
          escenario: `${comparacion.medidas.cimientoAnchoM.toFixed(2)} m`,
          delta: delta(base.cimientoAnchoM, comparacion.medidas.cimientoAnchoM),
        },
        {
          etiqueta: 'Carga de servicio total',
          actual: `${base.cargaServicioT.toFixed(1)} t`,
          escenario: `${comparacion.medidas.cargaServicioT.toFixed(1)} t`,
          delta: delta(base.cargaServicioT, comparacion.medidas.cargaServicioT),
        },
        {
          etiqueta: 'Densidad de muros',
          actual: textoDensidad(base, datos.sistema),
          escenario: textoDensidad(comparacion.medidas, comparacion.datos.sistema),
          delta: datos.sistema === 'porticos' || comparacion.datos.sistema === 'porticos'
            ? ''
            : delta(base.densidadMinPct, comparacion.medidas.densidadMinPct),
        },
        {
          etiqueta: '¿Necesita ingeniero?',
          actual: base.requiereIngeniero ? 'Sí' : 'No',
          escenario: comparacion.medidas.requiereIngeniero ? 'Sí' : 'No',
          delta: '',
          tono: comparacion.medidas.requiereIngeniero ? 'bad' : 'ok',
        },
      ]
    : [];

  async function copiarEscenario() {
    if (!comparacion || !comparacion.ok) return;
    const escenarioOk = comparacion;
    const datosEscenario: DatosCasa = {
      ...escenarioOk.datos,
      nombre: `${datos.nombre} · escenario: ${activo.etiqueta}`,
    };
    try {
      await navigator.clipboard.writeText(textoIngeniero(datosEscenario, escenarioOk.resultado));
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 3000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="sugerir-card modelo-whatif">
      <div className="sugerir-head">
        <div>
          <div className="sugerir-title">¿Qué cambia si…?</div>
          <div className="sugerir-sub">
            Compara la casa actual con un cambio. Usa el mismo motor y las mismas reglas;
            no es un diseño alternativo.
          </div>
        </div>
        <span className="sugerir-beta">ORIENTATIVO</span>
      </div>

      <div className="modelo-whatif-escenarios" role="group" aria-label="Escenarios para comparar">
        {escenarios.map(escenario => (
          <button
            key={escenario.id}
            type="button"
            className={`modelo-whatif-chip ${activo.id === escenario.id ? 'active' : ''}`}
            onClick={() => { setElegido(escenario.id); setCopiado(false); }}
            aria-pressed={activo.id === escenario.id}
            title={escenario.detalle}
          >
            {escenario.etiqueta}
          </button>
        ))}
      </div>

      <div className="form-hint modelo-whatif-detalle">{activo.detalle}</div>

      {comparacion.ok ? (
        <>
          <div className="modelo-whatif-tabla" role="table" aria-label="Comparación de medidas">
            <div className="modelo-whatif-fila cabecera" role="row">
              <span role="columnheader">Medida</span>
              <span role="columnheader">Ahora</span>
              <span role="columnheader">Si cambia</span>
            </div>
            {filas.map(fila => (
              <div className="modelo-whatif-fila" role="row" key={fila.etiqueta}>
                <span role="cell">{fila.etiqueta}</span>
                <span role="cell" className="modelo-whatif-valor">{fila.actual}</span>
                <span
                  role="cell"
                  className={`modelo-whatif-valor ${fila.tono === 'bad' ? 'bad' : ''}`}
                >
                  {fila.escenario}{flecha(fila.delta)}
                </span>
              </div>
            ))}
          </div>

          {comparacion.medidas.requiereIngeniero && (
            <>
              <div className="aviso bad modelo-whatif-aviso">
                <span className="aviso-icon">⚠️</span>
                <div>
                  <strong>Este escenario sale de la envolvente.</strong>
                  <div style={{ marginTop: 3 }}>{comparacion.medidas.motivo}</div>
                </div>
              </div>
              <button
                type="button"
                className="btn-primary"
                style={{ marginTop: 8 }}
                onClick={copiarEscenario}
              >
                {copiado ? '✓ Datos del escenario copiados' : '📋 Copiar datos del escenario para mi ingeniero'}
              </button>
            </>
          )}

          <div className="form-hint" style={{ marginTop: 8 }} role="status">
            {comparacion.medidas.requiereIngeniero
              ? 'No compres material para este escenario: primero lleva estos datos al ingeniero.'
              : 'El escenario sigue siendo orientativo; no reemplaza la revisión de un ingeniero.'}
          </div>
        </>
      ) : (
        <div className="aviso bad modelo-whatif-aviso">
          <span className="aviso-icon">⚠️</span>
          <div>
            <strong>No se puede comparar este escenario.</strong>
            <div style={{ marginTop: 3 }}>{comparacion.error}</div>
          </div>
        </div>
      )}
    </div>
  );
};
