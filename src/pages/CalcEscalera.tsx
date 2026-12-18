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
import { vistaBase } from '../components/predimensionVista';
import { predimensionarEscalera } from '../engine/predimensionar';
import type { PredimensionEscalera } from '../engine/predimensionar';
import { useObraStore } from '../store/obraStore';
import { useModoEdificio } from '../store/modoEdificio';
import type { PrecargaCalculadora } from '../engine/modelo/precarga';
import { FC_OPCIONES, FC_AYUDA } from '../utils/fcOpciones';
import { getEtapa } from '../config/etapas';

const etapa = getEtapa('escalera');

const EscaleraViewer3D = React.lazy(() =>
  import('../components/EscaleraViewer3D').then(m => ({ default: m.EscaleraViewer3D }))
);

const HUELLAS: Array<{ id: HuellaOpcion; label: string }> = [
  { id: 'auto', label: 'Automática 27' },
  { id: 25, label: '25 cm (mín.)' },
  { id: 26, label: '26 cm' },
  { id: 27, label: '27 cm' },
  { id: 28, label: '28 cm' },
  { id: 'otra', label: 'Otra medida' },
];

type HuellaOpcion = 'auto' | 25 | 26 | 27 | 28 | 'otra';

export const CalcEscalera: React.FC<{ onBack: () => void; precarga?: PrecargaCalculadora }> = ({ onBack, precarga }) => {
  const pre = precarga?.etapa === 'escalera' ? precarga.valores : null;
  const { esEdificio } = useModoEdificio();
  const huellaPre: HuellaOpcion = pre
    ? ([25, 26, 27, 28].includes(pre.huella) ? pre.huella as 25 | 26 | 27 | 28 : 'otra')
    : 'auto';
  const [altura, setAltura] = useState(() => (pre ? String(pre.altura) : ''));
  const [ancho, setAncho]   = useState(() => (pre ? String(pre.ancho) : ''));
  const [huella, setHuella] = useState<HuellaOpcion>(huellaPre);
  const [huellaOtra, setHuellaOtra] = useState(() =>
    pre && huellaPre === 'otra' ? String(pre.huella) : '25'
  );
  const [lanza, setLanza]   = useState(() => (pre ? String(pre.lanza) : '15'));
  const [fc, setFc]         = useState<140|175|210|245|280>(() => pre?.fc ?? 210);
  const [avanzado, setAvanzado] = useState(false);
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null);
  const [error, setError]       = useState('');
  const [esEjemplo, setEsEjemplo] = useState(false);
  const [campoActivo, setCampoActivo] = useState<string | null>(null);

  // Predimensionado: la altura entre pisos y el ancho salen del contexto compartido.
  const contexto = useObraStore(s => s.contexto);
  const setContexto = useObraStore(s => s.setContexto);
  const [predAltura, setPredAltura] = useState(() =>
    pre ? String(pre.altura) : contexto.alturaPiso.toFixed(2)
  );
  const [predAncho, setPredAncho] = useState(() => (pre ? String(pre.ancho) : '0.90'));
  const [sugerencia, setSugerencia] = useState<PredimensionEscalera | null>(null);
  const [aplicado, setAplicado] = useState(false);
  const [predError, setPredError] = useState('');

  function sugerirMedida() {
    setPredError(''); setSugerencia(null); setAplicado(false);
    if (esEdificio) {
      setPredError('Modo Edificio 3–5: solo metrado con planos. Ingresa la medida del plano.');
      return;
    }
    const h = Number(predAltura);
    const a = Number(predAncho);
    if (!h || h <= 0 || !a || a <= 0) {
      setPredError('Escribe la altura entre pisos y el ancho de la escalera en metros.');
      return;
    }
    setSugerencia(predimensionarEscalera({
      contexto: { ...contexto, alturaPiso: h },
      ancho: a,
    }));
  }

  function aplicarMedida() {
    if (esEdificio) return;
    if (!sugerencia || sugerencia.requiereIngeniero) return;
    setAltura(String(sugerencia.altura));
    setAncho(String(sugerencia.ancho));
    setHuella(sugerencia.huella as 25 | 26 | 27 | 28);
    setLanza(String(sugerencia.lanza));
    setResultado(null);
    setEsEjemplo(false);
    setContexto({ alturaPiso: sugerencia.altura });
    setAplicado(true);
  }

  const huellaCm = huella === 'auto' ? 27 : huella === 'otra' ? Number(huellaOtra) : huella;
  const huellaValida = huella !== 'otra' || (Number(huellaOtra) > 0 && Number(huellaOtra) <= 60);

  function cargarEjemplo() {
    setAltura('2.8'); setAncho('0.9'); setHuella('auto'); setHuellaOtra('25');
    setLanza('15'); setFc(210);
    setEsEjemplo(true); setResultado(null); setError('');
  }

  function calcular_() {
    setError(''); setResultado(null);
    const r = calcular('escalera', {
      altura: Number(altura), ancho: Number(ancho),
      huella: huella === 'otra' ? Number(huellaOtra) : huella,
      lanza: Number(lanza) || 15, fc,
    });
    if ('error' in r) { setError(r.error); return; }
    setResultado(r);
  }

  const reset = () => setEsEjemplo(false);

  return (
    <div className="page">
      <div className="calc-header">
        <button className="btn-back" onClick={onBack}>←</button>
        <div className="calc-title">{etapa.icon} {etapa.tituloCalc}</div>
      </div>

      <ProyectoActivoBar />

      <PrecargaAviso precarga={precarga} />

      {esEdificio && (
        <AvisoSoloMetrado que="la altura entre pisos, el ancho, la huella y la lanza de la escalera" />
      )}

      <button className="btn-ejemplo" onClick={cargarEjemplo}>📐 Ver un ejemplo</button>

      {!esEdificio && (
      <PredimensionCard
        titulo="¿No sabes cuánto medirá cada escalón?"
        subtitulo="Calculamos huella y contrahuella con la regla de Blondel para la altura de tu casa."
        onSugerir={sugerirMedida}
        onAplicar={aplicarMedida}
        vista={sugerencia ? vistaBase(
          sugerencia,
          `Huella ${sugerencia.huella} cm · contrahuella ${sugerencia.contrahuella.toFixed(1)} cm`,
          `Ancho ${sugerencia.ancho.toFixed(2)} m · lanza ${sugerencia.lanza} cm · desarrollo ${sugerencia.desarrollo.toFixed(2)} m`,
        ) : null}
        error={predError}
        aplicado={aplicado}
        disabled={!predAltura || !predAncho}
      >
        <div className="form-grid-2">
          <div className="campo">
            <label htmlFor="pred-esc-altura">Altura entre pisos <span className="unidad">(m)</span></label>
            <input
              id="pred-esc-altura"
              type="number"
              inputMode="decimal"
              placeholder="Ej: 2.80"
              value={predAltura}
              onChange={e => { setPredAltura(e.target.value); setSugerencia(null); setAplicado(false); }}
            />
          </div>
          <div className="campo">
            <label htmlFor="pred-esc-ancho">Ancho de la escalera <span className="unidad">(m)</span></label>
            <input
              id="pred-esc-ancho"
              type="number"
              inputMode="decimal"
              placeholder="Ej: 0.90"
              value={predAncho}
              onChange={e => { setPredAncho(e.target.value); setSugerencia(null); setAplicado(false); }}
            />
          </div>
        </div>
      </PredimensionCard>
      )}

      {Number(altura) > 0 && Number(ancho) > 0 ? (
        <Suspense fallback={<ViewerCargando icon={etapa.icon} titulo={etapa.tituloVisor} />}>
          <EscaleraViewer3D
            altura={Number(altura) || 0}
            ancho={Number(ancho) || 0}
            huellaCm={huellaCm}
            lanzaCm={Number(lanza) || 15}
            campoActivo={campoActivo}
          />
        </Suspense>
      ) : (
        <ViewerEspera
          icon={etapa.icon}
          titulo={etapa.tituloVisor}
          mensaje="Ingresa la altura entre pisos y el ancho de la escalera. El visor mostrará tus escalones, no medidas de ejemplo."
        />
      )}

      <div className="form-card">
        <div className="form-section-title">Medidas de la obra</div>
        <div className="form-grid-2">
          <div className="campo">
            <label htmlFor="esc-altura">Altura entre pisos <span className="unidad">(m)</span></label>
            <input id="esc-altura" type="number" inputMode="decimal" placeholder="Ej: 2.80" value={altura}
              onFocus={() => setCampoActivo('altura')} onBlur={() => setCampoActivo(null)}
              onChange={e => { setAltura(e.target.value); reset(); }} />
          </div>
          <div className="campo">
            <label htmlFor="esc-ancho">Ancho de la escalera <span className="unidad">(m)</span></label>
            <input id="esc-ancho" type="number" inputMode="decimal" placeholder="Ej: 0.90" value={ancho}
              onFocus={() => setCampoActivo('ancho')} onBlur={() => setCampoActivo(null)}
              onChange={e => { setAncho(e.target.value); reset(); }} />
          </div>
        </div>

        <div className="campo">
          <label id="esc-huella-label">Huella del escalón <span className="unidad">(donde pones el pie)</span></label>
          <div className="aparejo-grid" role="group" aria-labelledby="esc-huella-label">
            {HUELLAS.map(op => (
              <button key={op.id} className={`aparejo-btn ${huella === op.id ? 'active' : ''}`}
                onClick={() => { setHuella(op.id); setCampoActivo('huella'); reset(); }}>
                <span className="ap-label">{op.label}</span>
              </button>
            ))}
          </div>
          {huella === 'otra' && (
            <div style={{ marginTop: 8 }}>
              <label htmlFor="esc-huella-otra">Escribe la huella <span className="unidad">(cm)</span></label>
              <input id="esc-huella-otra" type="number" inputMode="decimal" min={10} max={60}
                placeholder="Ej: 25" value={huellaOtra}
                onFocus={() => setCampoActivo('huella')} onBlur={() => setCampoActivo(null)}
                onChange={e => { setHuellaOtra(e.target.value); reset(); }} />
              <div className="form-hint">
                Mínimo normativo 25 cm (RNE A.010/A.020). Debajo de eso el motor lo marca en rojo.
              </div>
            </div>
          )}
        </div>

        <button className="avanzado-toggle" onClick={() => setAvanzado(a => !a)}>
          {avanzado ? '▲' : '▼'} Ajustes avanzados
        </button>
        {avanzado && (
          <div className="form-grid-2" style={{ marginTop: 8 }}>
            <div className="campo">
              <label htmlFor="esc-lanza">Espesor de la losa (lanza) <span className="unidad">(cm)</span></label>
              <input id="esc-lanza" type="number" inputMode="decimal" placeholder="Usual: 15" value={lanza}
                onFocus={() => setCampoActivo('lanza')} onBlur={() => setCampoActivo(null)}
                onChange={e => { setLanza(e.target.value); reset(); }} />
              <div className="form-hint">En vivienda va de 12 a 15 cm. Más espesor significa más concreto.</div>
            </div>
            <div className="campo">
              <label htmlFor="esc-fc">Resistencia del concreto <span className="unidad">(kg/cm²)</span></label>
              <select id="esc-fc" value={fc} onChange={e => { setFc(Number(e.target.value) as 140|175|210|245|280); reset(); }}>
                {FC_OPCIONES.map(o => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
              </select>
              <div style={{ fontSize: '0.68rem', color: 'var(--c-muted)', marginTop: 4 }}>{FC_AYUDA}</div>
            </div>
          </div>
        )}
      </div>

      {error && <div className="aviso bad" style={{ marginBottom: 12 }}><span className="aviso-icon">🔴</span>{error}</div>}
      <button className="btn-primary" onClick={calcular_} disabled={!altura || !ancho || !huellaValida}>Calcular materiales</button>
      {resultado && <div style={{ marginTop: 20 }}><Resultado resultado={resultado} idCalc="escalera" esEjemplo={esEjemplo} /></div>}
    </div>
  );
};
