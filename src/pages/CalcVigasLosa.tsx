import React, { Suspense, useState } from 'react';
import { calcular } from '../engine/calc';
import type { ResultadoCalculo } from '../engine/types';
import { Resultado } from '../components/Resultado';
import { AvisoSoloMetrado } from '../components/AvisoEdificio';
import { ProyectoActivoBar } from '../components/ProyectoActivoBar';
import { ViewerCargando } from '../components/ViewerCargando';
import { ViewerEspera } from '../components/ViewerEspera';
import { PredimensionCard } from '../components/PredimensionCard';
import { PrecargaAviso } from '../components/PrecargaAviso';
import { vistaBase } from '../components/predimensionVista';
import { predimensionarViga, predimensionarLosa } from '../engine/predimensionar';
import type { PredimensionViga, PredimensionLosa } from '../engine/predimensionar';
import type { PrecargaCalculadora } from '../engine/modelo/precarga';
import { useObraStore } from '../store/obraStore';
import { useModoEdificio } from '../store/modoEdificio';
import { FC_OPCIONES, FC_AYUDA } from '../utils/fcOpciones';
import { getEtapa } from '../config/etapas';

const etapaVigas = getEtapa('vigas');
const etapaLosa = getEtapa('losa');

const VigaViewer3D = React.lazy(() =>
  import('../components/VigaViewer3D').then(m => ({ default: m.VigaViewer3D }))
);
const LosaViewer3D = React.lazy(() =>
  import('../components/LosaViewer3D').then(m => ({ default: m.LosaViewer3D }))
);

const DIAMETROS = ['3/8', '1/2', '5/8', '3/4', '1/4'] as const;

export const CalcVigas: React.FC<{ onBack: () => void; precarga?: PrecargaCalculadora }> = ({ onBack, precarga }) => {
  const pre = precarga?.etapa === 'vigas' ? precarga.valores : null;
  const { esEdificio } = useModoEdificio();
  const [b, setB]         = useState(() => (pre ? String(pre.b) : ''));
  const [h, setH]         = useState(() => (pre ? String(pre.h) : ''));
  const [luz, setLuz]     = useState(() => (pre ? String(pre.luz) : ''));
  const [cant, setCant]   = useState(() => (pre ? String(pre.cant) : ''));
  const [nSup, setNSup]   = useState('2');
  const [dSup, setDSup]   = useState<string>('1/2');
  const [nInf, setNInf]   = useState('3');
  const [dInf, setDInf]   = useState<string>('1/2');
  const [dEst, setDEst]   = useState<string>('3/8');
  const [sis, setSis]     = useState<'confinada'|'porticos'>(() => pre?.sis ?? 'confinada');
  const [espesorLosa, setEspesorLosa] = useState(() => (pre?.espesorLosa ? String(pre.espesorLosa) : '0'));
  const tipoViga = pre?.tipoViga;
  const [avanzado, setAvanzado] = useState(false);
  const [rec, setRec]     = useState(() => (pre ? String(pre.rec) : '4'));
  const [fc, setFc]       = useState<140|175|210|245|280>(() => pre?.fc ?? 210);
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null);
  const [error, setError]       = useState('');
  const [esEjemplo, setEsEjemplo] = useState(false);
  const [campoActivo, setCampoActivo] = useState<string | null>(null);

  // Predimensionado: luz y sistema vienen del contexto compartido.
  const contexto = useObraStore(s => s.contexto);
  const setContexto = useObraStore(s => s.setContexto);
  const [predLuz, setPredLuz] = useState(() => String(pre?.luz ?? contexto.luz));
  const [predSis, setPredSis] = useState<'confinada' | 'porticos'>(() => pre?.sis ?? contexto.sistema);
  const [sugerencia, setSugerencia] = useState<PredimensionViga | null>(null);
  const [aplicado, setAplicado] = useState(false);
  const [predError, setPredError] = useState('');

  function sugerirMedida() {
    setPredError(''); setSugerencia(null); setAplicado(false);
    if (esEdificio) {
      setPredError('Modo Edificio 3–5: solo metrado con planos. Ingresa la medida del plano.');
      return;
    }
    const l = Number(predLuz);
    if (!l || l <= 0) {
      setPredError('Escribe la luz de la viga en metros (ej. 4).');
      return;
    }
    setSugerencia(predimensionarViga({
      contexto: { ...contexto, sistema: predSis, luz: l },
      espesorLosa: Number(espesorLosa) || 0,
    }));
  }

  function aplicarMedida() {
    if (esEdificio) return;
    if (!sugerencia || sugerencia.requiereIngeniero) return;
    setB(String(sugerencia.b));
    setH(String(sugerencia.h));
    setLuz(String(Number(predLuz)));
    setNSup(String(sugerencia.nSup));
    setDSup(sugerencia.dSup);
    setNInf(String(sugerencia.nInf));
    setDInf(sugerencia.dInf);
    setDEst(sugerencia.dEst);
    setRec(String(sugerencia.rec));
    setSis(predSis);
    setResultado(null);
    setEsEjemplo(false);
    setContexto({ sistema: predSis, luz: Number(predLuz) });
    setAplicado(true);
  }

  function cargarEjemplo() {
    setB('25'); setH('40'); setLuz('4'); setCant('4');
    setNSup('2'); setDSup('1/2'); setNInf('3'); setDInf('1/2');
    setDEst('3/8'); setRec('4'); setFc(210); setSis('confinada'); setEspesorLosa('0');
    setEsEjemplo(true); setResultado(null); setError('');
  }

  function calcular_() {
    setError(''); setResultado(null);
    const r = calcular('vigas', {
      b: Number(b), h: Number(h), luz: Number(luz), cant: Number(cant),
      nSup: Number(nSup), dSup, nInf: Number(nInf), dInf,
      dEst, rec: Number(rec), fc, sis, tipoViga, espesorLosa: Number(espesorLosa) || 0,
    });
    if ('error' in r) { setError(r.error); return; }
    setResultado(r);
  }

  const reset = () => setEsEjemplo(false);

  return (
    <div className="page">
      <div className="calc-header">
        <button className="btn-back" onClick={onBack}>←</button>
        <div className="calc-title">{etapaVigas.icon} {etapaVigas.tituloCalc}</div>
      </div>

      <ProyectoActivoBar />

      <PrecargaAviso precarga={precarga} />

      {esEdificio && (
        <AvisoSoloMetrado que="la base, el peralte, la luz y el acero de la viga" />
      )}

      <button className="btn-ejemplo" onClick={cargarEjemplo}>📐 Ver un ejemplo</button>

      {!esEdificio && (
      <PredimensionCard
        titulo="¿No sabes qué viga usar?"
        subtitulo="Te damos la sección y el acero de una viga de confinamiento para casa de 1–2 pisos."
        onSugerir={sugerirMedida}
        onAplicar={aplicarMedida}
        vista={sugerencia ? vistaBase(
          sugerencia,
          `${sugerencia.b} × ${sugerencia.h} cm`,
          `${sugerencia.nSup} Ø ${sugerencia.dSup}" arriba · ${sugerencia.nInf} Ø ${sugerencia.dInf}" abajo · estribos Ø ${sugerencia.dEst}"`,
        ) : null}
        error={predError}
        aplicado={aplicado}
        disabled={!predLuz}
      >
        <div className="campo">
          <label htmlFor="pred-vig-luz">Luz de la viga <span className="unidad">(m, entre apoyos)</span></label>
          <input
            id="pred-vig-luz"
            type="number"
            inputMode="decimal"
            placeholder="Ej: 4"
            value={predLuz}
            onChange={e => { setPredLuz(e.target.value); setSugerencia(null); setAplicado(false); }}
          />
        </div>
        <div className="campo">
          <label id="pred-vig-sis-label">¿La viga está entre muros o es libre?</label>
          <div className="btn-row" role="group" aria-labelledby="pred-vig-sis-label">
            {([['confinada','Entre muros (confinada)'],['porticos','Libre (pórtico)']] as const).map(([v, label]) => (
              <button
                key={v}
                type="button"
                className={`aparejo-btn ${predSis === v ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => { setPredSis(v); setSugerencia(null); setAplicado(false); }}
              >
                <span className="ap-label" style={{ fontSize: '0.76rem' }}>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </PredimensionCard>
      )}

      {Number(b) > 0 && Number(h) > 0 && Number(luz) > 0 ? (
        <Suspense fallback={<ViewerCargando icon={etapaVigas.icon} titulo={etapaVigas.tituloVisor} />}>
          <VigaViewer3D
            b={Number(b) || 0}
            h={Number(h) || 0}
            luz={Number(luz) || 0}
            nSup={Number(nSup) || 0}
            dSup={dSup}
            nInf={Number(nInf) || 0}
            dInf={dInf}
            dEst={dEst}
            rec={Number(rec) || 0}
            sis={sis}
            espesorLosa={Number(espesorLosa) || 0}
            campoActivo={campoActivo}
          />
        </Suspense>
      ) : (
        <ViewerEspera
          icon={etapaVigas.icon}
          titulo={etapaVigas.tituloVisor}
          mensaje="Ingresa la base, el alto y el largo de la viga. El visor mostrará tu viga, no medidas de ejemplo."
        />
      )}

      <div className="form-card">
        <div className="form-section-title">Medidas de la obra</div>
        <div className="campo">
          <label htmlFor="vig-cant">¿Cuántas vigas? <span className="unidad">(und)</span></label>
          <input id="vig-cant" type="number" inputMode="decimal" placeholder="Ej: 4" value={cant} onChange={e => { setCant(e.target.value); reset(); }} />
        </div>
        <div className="campo">
          <label htmlFor="vig-luz">¿Cuántos metros mide la viga de largo? <span className="unidad">(m)</span></label>
          <input id="vig-luz" type="number" inputMode="decimal" placeholder="Ej: 4" value={luz}
            onFocus={() => setCampoActivo('luz')} onBlur={() => setCampoActivo(null)}
            onChange={e => { setLuz(e.target.value); reset(); }} />
        </div>
        <div className="form-grid-2">
          <div className="campo">
            <label htmlFor="vig-b">¿Cuánto mide la base? <span className="unidad">(cm)</span></label>
            <input id="vig-b" type="number" inputMode="decimal" placeholder="Ej: 25" value={b}
              onFocus={() => setCampoActivo('b')} onBlur={() => setCampoActivo(null)}
              onChange={e => { setB(e.target.value); reset(); }} />
          </div>
          <div className="campo">
            <label htmlFor="vig-h">¿Cuánto mide de alto (peralte)? <span className="unidad">(cm)</span></label>
            <input id="vig-h" type="number" inputMode="decimal" placeholder="Ej: 40" value={h}
              onFocus={() => setCampoActivo('h')} onBlur={() => setCampoActivo(null)}
              onChange={e => { setH(e.target.value); reset(); }} />
          </div>
        </div>

        <div className="campo">
          <label id="vig-sup-label">Fierro de arriba — varillas y diámetro</label>
          <div className="form-grid-2" role="group" aria-labelledby="vig-sup-label">
            <input id="vig-sup-n" aria-label="Cantidad de varillas de arriba" type="number" inputMode="decimal" placeholder="Cantidad" value={nSup}
              onFocus={() => setCampoActivo('nSup')} onBlur={() => setCampoActivo(null)}
              onChange={e => { setNSup(e.target.value); reset(); }} />
            <select id="vig-sup-d" aria-label="Diámetro de varillas de arriba" value={dSup}
              onFocus={() => setCampoActivo('dSup')} onBlur={() => setCampoActivo(null)}
              onChange={e => { setDSup(e.target.value); reset(); }}>
              {DIAMETROS.map(d => <option key={d} value={d}>{d}"</option>)}
            </select>
          </div>
        </div>

        <div className="campo">
          <label id="vig-inf-label">Fierro de abajo — varillas y diámetro</label>
          <div className="form-grid-2" role="group" aria-labelledby="vig-inf-label">
            <input id="vig-inf-n" aria-label="Cantidad de varillas de abajo" type="number" inputMode="decimal" placeholder="Cantidad" value={nInf}
              onFocus={() => setCampoActivo('nInf')} onBlur={() => setCampoActivo(null)}
              onChange={e => { setNInf(e.target.value); reset(); }} />
            <select id="vig-inf-d" aria-label="Diámetro de varillas de abajo" value={dInf}
              onFocus={() => setCampoActivo('dInf')} onBlur={() => setCampoActivo(null)}
              onChange={e => { setDInf(e.target.value); reset(); }}>
              {DIAMETROS.map(d => <option key={d} value={d}>{d}"</option>)}
            </select>
          </div>
        </div>

        <div className="campo">
          <label id="vig-sis-label">¿La viga está entre muros o es libre?</label>
          <div className="btn-row" role="group" aria-labelledby="vig-sis-label">
            {([['confinada','Entre muros (confinada)'],['porticos','Libre (pórtico)']] as const).map(([v, label]) => (
              <button key={v} className={`aparejo-btn ${sis === v ? 'active' : ''}`} style={{ flex: 1 }} onClick={() => { setSis(v); reset(); }}>
                <span className="ap-label" style={{ fontSize: '0.76rem' }}>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <button className="avanzado-toggle" onClick={() => setAvanzado(a => !a)}>
          {avanzado ? '▲' : '▼'} Ajustes avanzados
        </button>
        {avanzado && (
          <div className="form-grid-2">
            <div className="campo">
              <label htmlFor="vig-dest">Estribo <span className="unidad">(diámetro)</span></label>
              <select id="vig-dest" value={dEst} onChange={e => { setDEst(e.target.value); reset(); }}>
                {DIAMETROS.map(d => <option key={d} value={d}>{d}"</option>)}
              </select>
            </div>
            <div className="campo">
              <label htmlFor="vig-rec">Recubrimiento <span className="unidad">(cm)</span></label>
              <input id="vig-rec" type="number" inputMode="decimal" placeholder="Usual: 4" value={rec} onChange={e => { setRec(e.target.value); reset(); }} />
            </div>
            <div className="campo" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="vig-espesor-losa">Losa apoyada sobre la viga <span className="unidad">(cm)</span></label>
              <input id="vig-espesor-losa" type="number" inputMode="decimal" placeholder="Usual: 0" value={espesorLosa} onChange={e => { setEspesorLosa(e.target.value); reset(); }} />
              <div style={{ fontSize: '0.68rem', color: 'var(--c-muted)', marginTop: 4 }}>Si la viga lleva losa encima, se descuenta del hormigón y del encofrado lateral.</div>
            </div>
            <div className="campo" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="vig-fc">Resistencia del concreto <span className="unidad">(kg/cm²)</span></label>
              <select id="vig-fc" value={fc} onChange={e => { setFc(Number(e.target.value) as 140|175|210|245|280); reset(); }}>
                {FC_OPCIONES.map(o => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
              </select>
              <div style={{ fontSize: '0.68rem', color: 'var(--c-muted)', marginTop: 4 }}>{FC_AYUDA}</div>
            </div>
          </div>
        )}
      </div>

      {error && <div className="aviso bad" style={{ marginBottom: 12 }}><span className="aviso-icon">🔴</span>{error}</div>}
      <button className="btn-primary" onClick={calcular_} disabled={!b || !h || !luz || !cant}>Calcular materiales</button>
      {resultado && <div style={{ marginTop: 20 }}><Resultado resultado={resultado} idCalc="vigas" esEjemplo={esEjemplo} /></div>}
    </div>
  );
};

// ─── Losa ──────────────────────────────────────────────────────────────────────
export const CalcLosa: React.FC<{ onBack: () => void; precarga?: PrecargaCalculadora }> = ({ onBack, precarga }) => {
  const pre = precarga?.etapa === 'losa' ? precarga.valores : null;
  const { esEdificio } = useModoEdificio();
  const [largo, setLargo]   = useState(() => (pre ? String(pre.largo) : ''));
  const [ancho, setAncho]   = useState(() => (pre ? String(pre.ancho) : ''));
  const [espesor, setEspesor] = useState<'auto'|17|20|22|25|30>(() =>
    pre ? (pre.espesor as 17 | 20 | 22 | 25 | 30) : 'auto'
  );
  const [fc, setFc]         = useState<140|175|210|245|280>(() => pre?.fc ?? 210);
  const [nInf, setNInf]     = useState('2');
  const [dInf, setDInf]     = useState<string>('1/2');
  const [nBast, setNBast]   = useState('1');
  const [dBast, setDBast]   = useState<string>('3/8');
  const [avanzado, setAvanzado] = useState(false);
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null);
  const [error, setError]       = useState('');
  const [esEjemplo, setEsEjemplo] = useState(false);
  const [campoActivo, setCampoActivo] = useState<string | null>(null);

  // Predimensionado: la luz y la planta vienen del contexto compartido.
  const contexto = useObraStore(s => s.contexto);
  const setContexto = useObraStore(s => s.setContexto);
  const [predLargo, setPredLargo] = useState(() => String(pre?.largo ?? contexto.luz));
  const [predAncho, setPredAncho] = useState(() =>
    pre ? String(pre.ancho) : (contexto.planta ? String(contexto.planta.ancho) : '')
  );
  const [sugerencia, setSugerencia] = useState<PredimensionLosa | null>(null);
  const [aplicado, setAplicado] = useState(false);
  const [predError, setPredError] = useState('');

  function sugerirMedida() {
    setPredError(''); setSugerencia(null); setAplicado(false);
    if (esEdificio) {
      setPredError('Modo Edificio 3–5: solo metrado con planos. Ingresa la medida del plano.');
      return;
    }
    const l = Number(predLargo);
    const a = Number(predAncho);
    if (!l || l <= 0 || !a || a <= 0) {
      setPredError('Escribe el largo (luz de la vigueta) y el ancho del paño en metros.');
      return;
    }
    setSugerencia(predimensionarLosa({ contexto, largo: l, ancho: a }));
  }

  function aplicarMedida() {
    if (esEdificio) return;
    if (!sugerencia || sugerencia.requiereIngeniero) return;
    setLargo(String(Number(predLargo)));
    setAncho(String(Number(predAncho)));
    setEspesor(sugerencia.espesor);
    setNInf(String(sugerencia.nInf));
    setDInf(sugerencia.dInf);
    setNBast(String(sugerencia.nBast));
    setDBast(sugerencia.dBast);
    setResultado(null);
    setEsEjemplo(false);
    setContexto({ luz: Number(predLargo) });
    setAplicado(true);
  }

  function cargarEjemplo() {
    setLargo('4'); setAncho('3.5'); setEspesor('auto'); setFc(210);
    setNInf('2'); setDInf('1/2'); setNBast('1'); setDBast('3/8');
    setEsEjemplo(true); setResultado(null); setError('');
  }

  function calcular_() {
    setError(''); setResultado(null);
    const r = calcular('losa', {
      largo: Number(largo), ancho: Number(ancho),
      espesor, fc, nInf: Number(nInf), dInf,
      nBast: Number(nBast), dBast,
    });
    if ('error' in r) { setError(r.error); return; }
    setResultado(r);
  }

  const reset = () => setEsEjemplo(false);

  return (
    <div className="page">
      <div className="calc-header">
        <button className="btn-back" onClick={onBack}>←</button>
        <div className="calc-title">{etapaLosa.icon} {etapaLosa.tituloCalc}</div>
      </div>

      <ProyectoActivoBar />

      <PrecargaAviso precarga={precarga} />

      {esEdificio && (
        <AvisoSoloMetrado que="el largo, el ancho, el espesor y el acero de la losa" />
      )}

      <button className="btn-ejemplo" onClick={cargarEjemplo}>📐 Ver un ejemplo</button>

      {!esEdificio && (
      <PredimensionCard
        titulo="¿No sabes cuánto va a medir el techo?"
        subtitulo="Con la luz de la vigueta te damos el espesor de losa aligerada y su acero."
        onSugerir={sugerirMedida}
        onAplicar={aplicarMedida}
        vista={sugerencia ? vistaBase(
          sugerencia,
          `Losa aligerada de ${sugerencia.espesor} cm`,
          `${sugerencia.nInf} Ø ${sugerencia.dInf}" por vigueta · ${sugerencia.nBast} bastón Ø ${sugerencia.dBast}"`,
        ) : null}
        error={predError}
        aplicado={aplicado}
        disabled={!predLargo || !predAncho}
      >
        <div className="form-grid-2">
          <div className="campo">
            <label htmlFor="pred-losa-largo">Luz de la vigueta <span className="unidad">(m)</span></label>
            <input
              id="pred-losa-largo"
              type="number"
              inputMode="decimal"
              placeholder="Ej: 4"
              value={predLargo}
              onChange={e => { setPredLargo(e.target.value); setSugerencia(null); setAplicado(false); }}
            />
          </div>
          <div className="campo">
            <label htmlFor="pred-losa-ancho">Ancho del paño <span className="unidad">(m)</span></label>
            <input
              id="pred-losa-ancho"
              type="number"
              inputMode="decimal"
              placeholder="Ej: 3.5"
              value={predAncho}
              onChange={e => { setPredAncho(e.target.value); setSugerencia(null); setAplicado(false); }}
            />
          </div>
        </div>
      </PredimensionCard>
      )}

      {Number(largo) > 0 && Number(ancho) > 0 ? (
        <Suspense fallback={<ViewerCargando icon={etapaLosa.icon} titulo={etapaLosa.tituloVisor} />}>
          <LosaViewer3D
            largo={Number(largo) || 0}
            ancho={Number(ancho) || 0}
            espesor={espesor === 'auto' ? 0 : Number(espesor)}
            campoActivo={campoActivo}
          />
        </Suspense>
      ) : (
        <ViewerEspera
          icon={etapaLosa.icon}
          titulo={etapaLosa.tituloVisor}
          mensaje="Ingresa largo y ancho del paño. El visor mostrará tu losa, no medidas de ejemplo."
        />
      )}

      <div className="form-card">
        <div className="form-section-title">Medidas de la obra</div>
        <div className="form-grid-2">
          <div className="campo">
            <label htmlFor="losa-largo">¿Cuántos metros mide de largo? <span className="unidad">(m)</span></label>
            <input id="losa-largo" type="number" inputMode="decimal" placeholder="Ej: 4" value={largo}
              onFocus={() => setCampoActivo('largo')} onBlur={() => setCampoActivo(null)}
              onChange={e => { setLargo(e.target.value); reset(); }} />
          </div>
          <div className="campo">
            <label htmlFor="losa-ancho">¿Cuántos metros mide de ancho? <span className="unidad">(m)</span></label>
            <input id="losa-ancho" type="number" inputMode="decimal" placeholder="Ej: 3.5" value={ancho}
              onFocus={() => setCampoActivo('ancho')} onBlur={() => setCampoActivo(null)}
              onChange={e => { setAncho(e.target.value); reset(); }} />
          </div>
        </div>
        <div className="form-hint" style={{ marginTop: -6, marginBottom: 10 }}>
          Las viguetas corren a lo largo. Con espesor “Automático”, la losa se dimensiona con esa luz.
        </div>

        <div className="campo">
          <label id="losa-espesor-label">Espesor de la losa</label>
          <div className="aparejo-grid" role="group" aria-labelledby="losa-espesor-label">
            {(['auto',17,20,22,25,30] as const).map(v => (
              <button key={v} className={`aparejo-btn ${espesor === v ? 'active' : ''}`} onClick={() => { setEspesor(v); reset(); }}>
                <span className="ap-label">{v === 'auto' ? 'Automático' : `${v} cm`}</span>
              </button>
            ))}
          </div>
        </div>

        <button className="avanzado-toggle" onClick={() => setAvanzado(a => !a)}>
          {avanzado ? '▲' : '▼'} Ajustes avanzados
        </button>
        {avanzado && (
          <div className="form-grid-2" style={{ marginTop: 8 }}>
            <div className="campo">
              <label htmlFor="losa-ninf">Varillas de vigueta <span className="unidad">(und)</span></label>
              <input id="losa-ninf" type="number" inputMode="decimal" placeholder="2" value={nInf} onChange={e => { setNInf(e.target.value); reset(); }} />
            </div>
            <div className="campo">
              <label htmlFor="losa-dinf">Diámetro</label>
              <select id="losa-dinf" value={dInf} onChange={e => { setDInf(e.target.value); reset(); }}>
                {(['3/8','1/2','5/8'] as const).map(d => <option key={d} value={d}>{d}"</option>)}
              </select>
            </div>
            <div className="campo">
              <label htmlFor="losa-nbast">Bastones <span className="unidad">(und)</span></label>
              <input id="losa-nbast" type="number" inputMode="decimal" placeholder="1" value={nBast} onChange={e => { setNBast(e.target.value); reset(); }} />
            </div>
            <div className="campo">
              <label htmlFor="losa-dbast">Diámetro</label>
              <select id="losa-dbast" value={dBast} onChange={e => { setDBast(e.target.value); reset(); }}>
                {(['3/8','1/2'] as const).map(d => <option key={d} value={d}>{d}"</option>)}
              </select>
            </div>
            <div className="campo" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="losa-fc">Resistencia del concreto <span className="unidad">(kg/cm²)</span></label>
              <select id="losa-fc" value={fc} onChange={e => { setFc(Number(e.target.value) as 140|175|210|245|280); reset(); }}>
                {FC_OPCIONES.map(o => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
              </select>
              <div style={{ fontSize: '0.68rem', color: 'var(--c-muted)', marginTop: 4 }}>{FC_AYUDA}</div>
            </div>
          </div>
        )}
      </div>

      {error && <div className="aviso bad" style={{ marginBottom: 12 }}><span className="aviso-icon">🔴</span>{error}</div>}
      <button className="btn-primary" onClick={calcular_} disabled={!largo || !ancho}>Calcular materiales</button>
      {resultado && <div style={{ marginTop: 20 }}><Resultado resultado={resultado} idCalc="losa" esEjemplo={esEjemplo} /></div>}
    </div>
  );
};
