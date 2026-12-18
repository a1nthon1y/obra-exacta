import React, { Suspense, useState } from 'react';
import { calcular } from '../engine/calc';
import type { ResultadoCalculo } from '../engine/types';
import { Resultado } from '../components/Resultado';
import { AvisoSoloMetrado } from '../components/AvisoEdificio';
import { ProyectoActivoBar } from '../components/ProyectoActivoBar';
import { PrecargaAviso } from '../components/PrecargaAviso';
import { ViewerCargando } from '../components/ViewerCargando';
import { ViewerEspera } from '../components/ViewerEspera';
import { PredimensionCard } from '../components/PredimensionCard';
import { vistaBase, SUELO_OPCIONES } from '../components/predimensionVista';
import { predimensionarCimiento } from '../engine/predimensionar';
import type { PredimensionCimiento } from '../engine/predimensionar';
import { useObraStore } from '../store/obraStore';
import { useModoEdificio } from '../store/modoEdificio';
import type { PrecargaCalculadora } from '../engine/modelo/precarga';
import { getEtapa } from '../config/etapas';

const etapa = getEtapa('cimientos');

const CimientoViewer3D = React.lazy(() =>
  import('../components/CimientoViewer3D').then(m => ({ default: m.CimientoViewer3D }))
);

const EJEMPLO: Record<string, object> = {
  cimientos: { largo: 30, ancho: 0.6, prof: 1.0, esp: 0.15, alto: 0.4, altoCimiento: 0.5 },
};

export const CalcCimientos: React.FC<{ onBack: () => void; precarga?: PrecargaCalculadora }> = ({ onBack, precarga }) => {
  const pre = precarga?.etapa === 'cimientos' ? precarga.valores : null;
  const { esEdificio } = useModoEdificio();
  const [largo, setLargo]   = useState(() => (pre ? String(pre.largo) : ''));
  const [ancho, setAncho]   = useState(() => (pre ? String(pre.ancho) : ''));
  const [prof, setProf]     = useState(() => (pre ? String(pre.prof) : ''));
  const [esp, setEsp]       = useState(() => (pre ? String(pre.esp) : '0.15'));
  const [alto, setAlto]     = useState('0.4');
  const [altoCimiento, setAltoCimiento] = useState('');
  const [campoActivo, setCampoActivo] = useState<string | null>(null);
  const [avanzado, setAvanzado] = useState(false);
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null);
  const [error, setError]   = useState('');
  const [esEjemplo, setEsEjemplo] = useState(false);

  // Predimensionado compartido: el contexto se lee aquí y se escribe al aplicar.
  const contexto = useObraStore(s => s.contexto);
  const setContexto = useObraStore(s => s.setContexto);
  const [predLargo, setPredLargo] = useState(() =>
    pre
      ? String(pre.largo)
      : (contexto.planta ? String(2 * (contexto.planta.largo + contexto.planta.ancho)) : '')
  );
  const [predPisos, setPredPisos] = useState<1 | 2>(contexto.pisos);
  const [predSuelo, setPredSuelo] = useState(contexto.suelo);
  const [sugerencia, setSugerencia] = useState<PredimensionCimiento | null>(null);
  const [aplicado, setAplicado] = useState(false);
  const [predError, setPredError] = useState('');

  const reset = () => setEsEjemplo(false);

  function sugerirMedida() {
    setPredError(''); setSugerencia(null); setAplicado(false);
    if (esEdificio) {
      setPredError('Modo Edificio 3–5: solo metrado con planos. Ingresa la medida del plano.');
      return;
    }
    const largoTotal = Number(predLargo);
    if (!largoTotal || largoTotal <= 0) {
      setPredError('Escribe el largo total del cimiento en metros (ej. 30).');
      return;
    }
    setSugerencia(predimensionarCimiento({
      contexto: { ...contexto, pisos: predPisos, suelo: predSuelo },
      largo: largoTotal,
    }));
  }

  function aplicarMedida() {
    if (esEdificio) return;
    if (!sugerencia || sugerencia.requiereIngeniero) return;
    setLargo(String(Number(predLargo)));
    setAncho(String(sugerencia.ancho));
    setProf(String(sugerencia.prof));
    setEsp(String(sugerencia.esp));
    setAlto(String(sugerencia.alto));
    setAltoCimiento(String(sugerencia.altoCimiento));
    setResultado(null);
    setEsEjemplo(false);
    setContexto({ pisos: predPisos, suelo: predSuelo });
    setAplicado(true);
  }

  function cargarEjemplo() {
    const e = EJEMPLO.cimientos as any;
    setLargo(String(e.largo)); setAncho(String(e.ancho));
    setProf(String(e.prof));   setEsp(String(e.esp)); setAlto(String(e.alto)); setAltoCimiento(String(e.altoCimiento));
    setEsEjemplo(true); setResultado(null); setError('');
  }

  function calcular_() {
    setError(''); setResultado(null);
    const r = calcular('cimientos', {
      largo: Number(largo), ancho: Number(ancho),
      prof: Number(prof), esp: Number(esp), alto: Number(alto),
      altoCimiento: Number(altoCimiento) || undefined,
    });
    if ('error' in r) { setError(r.error); return; }
    setResultado(r);
  }

  return (
    <div className="page">
      <div className="calc-header">
        <button className="btn-back" onClick={onBack}>←</button>
        <div className="calc-title">{etapa.icon} {etapa.tituloCalc}</div>
      </div>

      <ProyectoActivoBar />

      <PrecargaAviso precarga={precarga} />

      {esEdificio && (
        <AvisoSoloMetrado que="el largo, el ancho, la profundidad y el alto del cimiento" />
      )}

      <button className="btn-ejemplo" onClick={cargarEjemplo}>📐 Ver un ejemplo</button>

      {!esEdificio && (
      <PredimensionCard
        titulo="¿No sabes qué tan ancho va el cimiento?"
        subtitulo="Con el largo y el tipo de suelo te damos una medida de obra para casa de 1–2 pisos."
        onSugerir={sugerirMedida}
        onAplicar={aplicarMedida}
        vista={sugerencia ? vistaBase(
          sugerencia,
          `Ancho ${sugerencia.ancho.toFixed(2)} m · zanja ${sugerencia.prof.toFixed(2)} m`,
          `Sobrecimiento ${sugerencia.esp} m · cimiento ${sugerencia.altoCimiento} m · carga ${sugerencia.carga.toFixed(1)} t/m`,
        ) : null}
        error={predError}
        aplicado={aplicado}
        disabled={!predLargo}
      >
        <div className="form-grid-2">
          <div className="campo">
            <label htmlFor="pred-cim-largo">Largo total del cimiento <span className="unidad">(m)</span></label>
            <input
              id="pred-cim-largo"
              type="number"
              inputMode="decimal"
              placeholder="Ej: 30"
              value={predLargo}
              onChange={e => { setPredLargo(e.target.value); setSugerencia(null); setAplicado(false); }}
            />
          </div>
          <div className="campo">
            <label id="pred-cim-pisos-label">Pisos que carga</label>
            <div className="btn-row" role="group" aria-labelledby="pred-cim-pisos-label">
              {([1, 2] as const).map(p => (
                <button
                  key={p}
                  type="button"
                  className={`aparejo-btn ${predPisos === p ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => { setPredPisos(p); setSugerencia(null); setAplicado(false); }}
                >
                  <span className="ap-label">{p} piso{p > 1 ? 's' : ''}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="campo">
          <label id="pred-cim-suelo-label">Tipo de suelo</label>
          <div className="btn-row" role="group" aria-labelledby="pred-cim-suelo-label">
            {SUELO_OPCIONES.map(o => (
              <button
                key={o.valor}
                type="button"
                className={`aparejo-btn ${predSuelo === o.valor ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => { setPredSuelo(o.valor); setSugerencia(null); setAplicado(false); }}
              >
                <span className="ap-label" style={{ fontSize: '0.72rem' }}>{o.label}</span>
              </button>
            ))}
          </div>
        </div>
      </PredimensionCard>
      )}

      {Number(largo) > 0 && Number(ancho) > 0 && Number(prof) > 0 && Number(alto) > 0 ? (
        <Suspense fallback={<ViewerCargando icon={etapa.icon} titulo={etapa.tituloVisor} />}>
          <CimientoViewer3D
            largo={Number(largo) || 0}
            ancho={Number(ancho) || 0}
            prof={Number(prof) || 0}
            esp={Number(esp) || 0}
            alto={Number(alto) || 0}
            altoCimiento={Number(altoCimiento) || Math.min(0.5, Number(prof) || 0.5)}
            campoActivo={campoActivo}
          />
        </Suspense>
      ) : (
        <ViewerEspera
          icon={etapa.icon}
          titulo={etapa.tituloVisor}
          mensaje="Ingresa largo, ancho, profundidad de zanja y alto del sobrecimiento. El visor mostrará el cimiento en el fondo de la zanja, no medidas de ejemplo."
        />
      )}

      <div className="form-card">
        <div className="form-section-title">Medidas de la obra</div>
        <div className="campo">
          <label htmlFor="cim-largo">¿Cuántos metros mide el cimiento de largo? <span className="unidad">(m)</span></label>
          <input
            id="cim-largo"
            type="number"
            inputMode="decimal"
            placeholder="Ej: 30"
            value={largo}
            onFocus={() => setCampoActivo('largo')}
            onBlur={() => setCampoActivo(null)}
            onChange={e => { setLargo(e.target.value); reset(); }}
          />
        </div>
        <div className="campo">
          <label htmlFor="cim-ancho">¿Qué tan ancho va el cimiento? <span className="unidad">(m)</span></label>
          <input
            id="cim-ancho"
            type="number"
            inputMode="decimal"
            placeholder="Ej: 0.6"
            value={ancho}
            onFocus={() => setCampoActivo('ancho')}
            onBlur={() => setCampoActivo(null)}
            onChange={e => { setAncho(e.target.value); reset(); }}
          />
        </div>
        <div className="campo">
          <label htmlFor="cim-prof">¿Qué tan profundo se va a cavar? <span className="unidad">(m)</span></label>
          <input
            id="cim-prof"
            type="number"
            inputMode="decimal"
            placeholder="Ej: 1.0"
            value={prof}
            onFocus={() => setCampoActivo('prof')}
            onBlur={() => setCampoActivo(null)}
            onChange={e => { setProf(e.target.value); reset(); }}
          />
        </div>
        <div className="campo">
          <label htmlFor="cim-alto">¿Qué tan alto va el sobrecimiento? <span className="unidad">(m, visible sobre el terreno)</span></label>
          <input
            id="cim-alto"
            type="number"
            inputMode="decimal"
            placeholder="Ej: 0.4"
            value={alto}
            onFocus={() => setCampoActivo('alto')}
            onBlur={() => setCampoActivo(null)}
            onChange={e => { setAlto(e.target.value); reset(); }}
          />
        </div>

        <button className="avanzado-toggle" onClick={() => setAvanzado(a => !a)}>
          {avanzado ? '▲' : '▼'} Ajustes avanzados
        </button>
        {avanzado && (
          <>
            <div className="campo">
              <label htmlFor="cim-esp">Espesor del sobrecimiento <span className="unidad">(m)</span></label>
              <input
                id="cim-esp"
                type="number"
                inputMode="decimal"
                placeholder="Usual: 0.15"
                value={esp}
                onFocus={() => setCampoActivo('esp')}
                onBlur={() => setCampoActivo(null)}
                onChange={e => { setEsp(e.target.value); reset(); }}
              />
            </div>
            <div className="campo">
              <label htmlFor="cim-alto-cimiento">Altura del cimiento ciclópeo <span className="unidad">(m)</span></label>
              <input
                id="cim-alto-cimiento"
                type="number"
                inputMode="decimal"
                placeholder="Usual: 0.50 (se ajusta a la zanja)"
                value={altoCimiento}
                onFocus={() => setCampoActivo('altoCimiento')}
                onBlur={() => setCampoActivo(null)}
                onChange={e => { setAltoCimiento(e.target.value); reset(); }}
              />
            </div>
          </>
        )}
      </div>

      {error && <div className="aviso bad" style={{ marginBottom: 12 }}><span className="aviso-icon">🔴</span>{error}</div>}

      <button className="btn-primary" onClick={calcular_} disabled={!largo || !ancho || !prof || !alto}>
        Calcular materiales
      </button>

      {resultado && <div style={{ marginTop: 20 }}><Resultado resultado={resultado} idCalc="cimientos" esEjemplo={esEjemplo} /></div>}
    </div>
  );
};
