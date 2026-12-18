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
import { predimensionarMuro } from '../engine/predimensionar';
import type { PredimensionMuro } from '../engine/predimensionar';
import { useObraStore } from '../store/obraStore';
import { useModoEdificio } from '../store/modoEdificio';
import type { PrecargaCalculadora } from '../engine/modelo/precarga';
import { getEtapa } from '../config/etapas';

const etapa = getEtapa('muros');

const MuroViewer3D = React.lazy(() =>
  import('../components/MuroViewer3D').then(m => ({ default: m.MuroViewer3D }))
);

export const CalcMuros: React.FC<{ onBack: () => void; precarga?: PrecargaCalculadora }> = ({ onBack, precarga }) => {
  const pre = precarga?.etapa === 'muros' ? precarga.valores : null;
  const { esEdificio } = useModoEdificio();
  const [largo, setLargo]       = useState(() => (pre ? String(pre.largo) : ''));
  const [alto, setAlto]         = useState(() => (pre ? String(pre.alto) : ''));
  const [descontarVanos, setDescontarVanos] = useState(
    () => !!(pre && typeof pre.aberturas === 'number' && pre.aberturas > 0),
  );
  const [puertas, setPuertas]   = useState('0');
  const [altoP, setAltoP]       = useState('2.10');
  const [anchoP, setAnchoP]     = useState('0.90');
  const [ventanas, setVentanas] = useState('0');
  const [altoV, setAltoV]       = useState('1.20');
  const [anchoV, setAnchoV]     = useState('1.20');
  const [aparejo, setAparejo]   = useState<'soga'|'cabeza'|'canto'>(() => pre?.aparejo ?? 'soga');
  const [ladrillo, setLadrillo] = useState<'kk18'|'pand'>(() => pre?.ladrillo ?? 'kk18');
  const [uso, setUso]           = useState<'portante'|'tabique'>(() => pre?.uso ?? 'portante');
  const [campoActivo, setCampoActivo] = useState<string | null>(null);
  const [avanzado, setAvanzado] = useState(false);
  const [mezcla, setMezcla]     = useState('5');
  const [desL, setDesL]         = useState('5');
  const [desM, setDesM]         = useState('10');
  const [junta, setJunta]       = useState('1.5');
  const [lb, setLb] = useState(() => (pre ? String(pre.lb) : '24'));
  const [ab, setAb] = useState(() => (pre ? String(pre.ab) : '13'));
  const [hb, setHb] = useState(() => (pre ? String(pre.hb) : '9'));
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null);
  const [error, setError]       = useState('');
  const [esEjemplo, setEsEjemplo] = useState(false);

  // Predimensionado: altura libre sugerida a partir de la altura entre pisos.
  const contexto = useObraStore(s => s.contexto);
  const altoSugerido = pre ? String(pre.alto) : Math.max(2.2, contexto.alturaPiso - 0.3).toFixed(2);
  const [predAlto, setPredAlto] = useState(altoSugerido);
  const [sugerencia, setSugerencia] = useState<PredimensionMuro | null>(null);
  const [aplicado, setAplicado] = useState(false);
  const [predError, setPredError] = useState('');

  function sugerirMedida() {
    setPredError(''); setSugerencia(null); setAplicado(false);
    if (esEdificio) {
      setPredError('Modo Edificio 3–5: solo metrado con planos. Ingresa la medida del plano.');
      return;
    }
    const altoMuro = Number(predAlto);
    if (!altoMuro || altoMuro <= 0) {
      setPredError('Escribe la altura libre del muro en metros (ej. 2.5).');
      return;
    }
    setSugerencia(predimensionarMuro({ contexto, alto: altoMuro }));
  }

  function aplicarMedida() {
    if (esEdificio) return;
    if (!sugerencia || sugerencia.requiereIngeniero) return;
    setAlto(String(sugerencia.alto));
    setAparejo(sugerencia.aparejo);
    setLadrillo(sugerencia.ladrillo);
    setUso(sugerencia.uso);
    setLb(String(sugerencia.lb));
    setAb(String(sugerencia.ab));
    setHb(String(sugerencia.hb));
    setJunta(String(sugerencia.junta));
    setMezcla(String(sugerencia.mezcla));
    setResultado(null);
    setEsEjemplo(false);
    setAplicado(true);
  }

  function cargarEjemplo() {
    setLargo('10'); setAlto('2.5');
    setDescontarVanos(true);
    setPuertas('1'); setAltoP('2.10'); setAnchoP('0.90');
    setVentanas('1'); setAltoV('1.20'); setAnchoV('1.20');
    setAparejo('soga'); setLadrillo('kk18'); setUso('portante');
    setMezcla('5'); setDesL('5'); setDesM('10'); setJunta('1.5');
    setLb('24'); setAb('13'); setHb('9');
    setEsEjemplo(true); setResultado(null); setError('');
  }

  const numPuertasEfectivo = descontarVanos ? (Number(puertas) || 0) : 0;
  const numVentanasEfectivo = descontarVanos ? (Number(ventanas) || 0) : 0;
  const aberturasModelo = pre && typeof pre.aberturas === 'number' && pre.aberturas > 0
    ? pre.aberturas
    : 0;
  const usaVanosModelo = descontarVanos
    && aberturasModelo > 0
    && numPuertasEfectivo <= 0
    && numVentanasEfectivo <= 0;
  const areaVanosM2 = usaVanosModelo
    ? aberturasModelo
    : numPuertasEfectivo * (Number(altoP) || 0) * (Number(anchoP) || 0)
      + numVentanasEfectivo * (Number(altoV) || 0) * (Number(anchoV) || 0);

  function calcular_() {
    setError(''); setResultado(null);
    const r = calcular('muros', {
      largo: Number(largo), alto: Number(alto), aberturas: areaVanosM2,
      aparejo, ladrillo, lb: Number(lb), ab: Number(ab), hb: Number(hb),
      junta: Number(junta), desL: Number(desL), desM: Number(desM),
      mezcla: Number(mezcla), uso,
    });
    if ('error' in r) { setError(r.error); return; }
    setResultado(r);
  }

  const reset = () => setEsEjemplo(false);

  // Espesor y Esbeltez para advertencias tempranas
  const eMuroCm = aparejo === 'soga' ? Number(ab) || 13 : aparejo === 'cabeza' ? Number(lb) || 24 : Number(hb) || 9;
  const esbeltezNum = (Number(alto) > 0 && eMuroCm > 0) ? (Number(alto) / (eMuroCm / 100)) : 0;

  return (
    <div className="page">
      <div className="calc-header">
        <button className="btn-back" onClick={onBack}>←</button>
        <div className="calc-title">{etapa.icon} {etapa.tituloCalc}</div>
      </div>

      <ProyectoActivoBar />

      <PrecargaAviso precarga={precarga} />

      {esEdificio && (
        <AvisoSoloMetrado que="el largo, el alto, el aparejo y el ladrillo del muro" />
      )}

      <button className="btn-ejemplo" onClick={cargarEjemplo}>📐 Ver un ejemplo</button>

      {!esEdificio && (
      <PredimensionCard
        titulo="¿No sabes qué muro usar?"
        subtitulo="Te damos el tipo de muro portante y revisamos la esbeltez para casa de 1–2 pisos."
        onSugerir={sugerirMedida}
        onAplicar={aplicarMedida}
        vista={sugerencia ? vistaBase(
          sugerencia,
          `Muro de soga (${sugerencia.ab} cm) · King Kong 18 huecos`,
          `Junta ${sugerencia.junta} cm · mezcla 1:${sugerencia.mezcla} · altura ${sugerencia.alto.toFixed(2)} m`,
        ) : null}
        error={predError}
        aplicado={aplicado}
        disabled={!predAlto}
      >
        <div className="campo">
          <label htmlFor="pred-muro-alto">Altura libre del muro <span className="unidad">(m)</span></label>
          <input
            id="pred-muro-alto"
            type="number"
            inputMode="decimal"
            placeholder="Ej: 2.5"
            value={predAlto}
            onChange={e => { setPredAlto(e.target.value); setSugerencia(null); setAplicado(false); }}
          />
          <div className="form-hint">Es la altura del paño, sin contar la losa ni la viga solera.</div>
        </div>
      </PredimensionCard>
      )}

      {/* Visualizador 3D y Técnico */}
      {Number(largo) > 0 && Number(alto) > 0 ? (
        <Suspense fallback={<ViewerCargando icon={etapa.icon} titulo={etapa.tituloVisor} />}>
          <MuroViewer3D
            largo={Number(largo) || 0}
            alto={Number(alto) || 0}
            aparejo={aparejo}
            ladrillo={ladrillo}
            uso={uso}
            puertas={numPuertasEfectivo}
            altoP={Number(altoP) || 2.10}
            anchoP={Number(anchoP) || 0.90}
            ventanas={numVentanasEfectivo}
            altoV={Number(altoV) || 1.20}
            anchoV={Number(anchoV) || 1.20}
            lb={Number(lb) || 24}
            ab={Number(ab) || 13}
            hb={Number(hb) || 9}
            campoActivo={campoActivo}
          />
        </Suspense>
      ) : (
        <ViewerEspera
          icon={etapa.icon}
          titulo={etapa.tituloVisor}
          mensaje="Ingresa largo y alto del muro. El visor y la esbeltez se activan recién con tus medidas."
        />
      )}

      <div className="form-card">
        <div className="form-section-title">Medidas de la obra</div>

        {/* 1. Largo */}
        <div className="campo">
          <label htmlFor="muro-largo">¿Cuántos metros mide el muro de largo? <span className="unidad">(m)</span></label>
          <input
            id="muro-largo"
            type="number"
            inputMode="decimal"
            placeholder="Ej: 10"
            value={largo}
            onFocus={() => setCampoActivo('largo')}
            onBlur={() => setCampoActivo(null)}
            onChange={e => { setLargo(e.target.value); reset(); }}
          />
        </div>

        {/* 2. Alto */}
        <div className="campo">
          <label htmlFor="muro-alto">¿Cuánto mide de alto el muro? <span className="unidad">(m)</span></label>
          <input
            id="muro-alto"
            type="number"
            inputMode="decimal"
            placeholder="Ej: 2.5"
            value={alto}
            onFocus={() => setCampoActivo('alto')}
            onBlur={() => setCampoActivo(null)}
            onChange={e => { setAlto(e.target.value); reset(); }}
          />
        </div>

        {/* 3. Aparejo */}
        <div className="campo">
          <label id="muro-aparejo-label">¿Cómo va colocado el ladrillo? (Aparejo / Espesor)</label>
          <div className="aparejo-grid" role="group" aria-labelledby="muro-aparejo-label">
            {([
              ['soga','🧱',`Soga (${Number(ab) || 13} cm)`],
              ['cabeza','🪨',`Cabeza (${Number(lb) || 24} cm)`],
              ['canto','📦',`Canto (${Number(hb) || 9} cm)`],
            ] as const).map(([v, icon, label]) => (
              <button
                key={v}
                type="button"
                className={`aparejo-btn ${aparejo === v ? 'active' : ''}`}
                onMouseEnter={() => setCampoActivo('aparejo')}
                onMouseLeave={() => setCampoActivo(null)}
                onClick={() => { setAparejo(v); setCampoActivo('aparejo'); reset(); }}
              >
                <span className="ap-icon">{icon}</span>
                <span className="ap-label">{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 4. Tipo de ladrillo */}
        <div className="campo">
          <label id="muro-ladrillo-label">¿Qué tipo de ladrillo se usará?</label>
          <div className="btn-row" role="group" aria-labelledby="muro-ladrillo-label">
            {([['kk18','🧱 King Kong 18 huecos (Estructural)'],['pand','📦 Pandereta (Tabiquería)']] as const).map(([v, label]) => (
              <button
                key={v}
                type="button"
                className={`aparejo-btn ${ladrillo === v ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => { setLadrillo(v); reset(); }}
              >
                <span className="ap-label" style={{ fontSize: '0.78rem' }}>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 5. Uso estructural */}
        <div className="campo">
          <label id="muro-uso-label">¿El muro sostiene el techo o peso del piso superior?</label>
          <div className="btn-row" role="group" aria-labelledby="muro-uso-label">
            {([['portante','🏛️ Sí, sostiene techo (Portante)'],['tabique','🚪 No, solo división (Tabique)']] as const).map(([v, label]) => (
              <button
                key={v}
                type="button"
                className={`aparejo-btn ${uso === v ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => { setUso(v); reset(); }}
              >
                <span className="ap-label" style={{ fontSize: '0.78rem' }}>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Alerta de Esbeltez interactiva */}
        {esbeltezNum > 20 && (
          <div className="aviso bad" style={{ margin: '8px 0 14px' }}>
            <span className="aviso-icon">🔴</span>
            <div>
              <strong>Esbeltez crítica {esbeltezNum.toFixed(1)}:</strong> La altura del muro supera el límite sísmico máximo de 20 permitido por la Norma E.070 para este espesor ({(eMuroCm)} cm). Se requiere viga de amarre intermedia o mayor espesor (aparejo de cabeza).
            </div>
          </div>
        )}

        {/* Alerta de Pandereta portante */}
        {ladrillo === 'pand' && uso === 'portante' && (
          <div className="aviso bad" style={{ margin: '8px 0 14px' }}>
            <span className="aviso-icon">⛔</span>
            <div>
              <strong>PROHIBIDO POR NORMA TÉCNICA E.070:</strong> El ladrillo pandereta tiene huecos tubulares que colapsan en sismos. <em>No debe usarse en muros portantes.</em> Usa King Kong 18 huecos.
            </div>
          </div>
        )}

        {/* ── SECCIÓN COLAPSABLE: PUERTAS Y VENTANAS ── */}
        <button
          type="button"
          className="avanzado-toggle"
          style={{
            marginTop: 6,
            marginBottom: 8,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderColor: descontarVanos ? 'var(--c-accent)' : undefined,
          }}
          onClick={() => {
            setDescontarVanos(v => {
              const next = !v;
              if (next && puertas === '0' && ventanas === '0') {
                setPuertas('1');
              }
              return next;
            });
            reset();
          }}
        >
          <span>
            {descontarVanos ? '▲' : '▼'} Descontar puertas y ventanas (opcional)
          </span>
          {descontarVanos && areaVanosM2 > 0 && (
            <span style={{ fontSize: '0.72rem', color: 'var(--c-text)', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
              -{areaVanosM2.toFixed(2)} m²
            </span>
          )}
        </button>

        {descontarVanos && (
          <div style={{ marginBottom: 14, padding: '12px', background: 'var(--c-surface2)', borderRadius: 'var(--radius-sm)', border: '1.5px solid var(--c-border)' }}>
            {aberturasModelo > 0 && (
              <div className="form-hint" style={{ marginBottom: 10 }}>
                {usaVanosModelo
                  ? `Del modelo: este muro trae ${aberturasModelo.toFixed(2)} m² de vanos declarados (ancho × altura asumida de 2.1 m). Se descuentan automáticamente; si agregas puertas o ventanas abajo, reemplazan ese valor.`
                  : `Este muro trae ${aberturasModelo.toFixed(2)} m² de vanos en el modelo, pero ingresaste puertas o ventanas manuales: se usa tu valor manual. Ponlas en 0 para volver al vano del modelo.`}
              </div>
            )}
            {/* Puertas */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label id="muro-puertas-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--c-muted)', margin: 0 }}>
                🚪 Puertas en este muro
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: 4, background: 'var(--c-surface)', border: '1px solid var(--c-border)', color: 'var(--c-text)', cursor: 'pointer' }}
                  onClick={() => { setPuertas('1'); setAltoP('2.10'); setAnchoP('0.90'); reset(); }}
                >
                  1 estándar (0.90×2.10)
                </button>
                {Number(puertas) > 0 && (
                  <button
                    type="button"
                    className="chip-remove"
                    onClick={() => { setPuertas('0'); reset(); }}
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>

            <div className="form-grid-3" style={{ marginBottom: 14 }} role="group" aria-labelledby="muro-puertas-label">
              <div className="campo" style={{ margin: 0 }}>
                <label htmlFor="muro-puertas-cant">Cantidad <span className="unidad">(und)</span></label>
                <input
                  id="muro-puertas-cant"
                  type="number"
                  inputMode="decimal"
                  placeholder="0"
                  value={puertas}
                  onFocus={() => setCampoActivo('puertas')}
                  onBlur={() => setCampoActivo(null)}
                  onChange={e => { setPuertas(e.target.value); reset(); }}
                />
              </div>
              <div className="campo" style={{ margin: 0 }}>
                <label htmlFor="muro-puertas-alto">Alto <span className="unidad">(m)</span></label>
                <input
                  id="muro-puertas-alto"
                  type="number"
                  inputMode="decimal"
                  placeholder="2.10"
                  value={altoP}
                  onFocus={() => setCampoActivo('puertas')}
                  onBlur={() => setCampoActivo(null)}
                  onChange={e => { setAltoP(e.target.value); reset(); }}
                />
              </div>
              <div className="campo" style={{ margin: 0 }}>
                <label htmlFor="muro-puertas-ancho">Ancho <span className="unidad">(m)</span></label>
                <input
                  id="muro-puertas-ancho"
                  type="number"
                  inputMode="decimal"
                  placeholder="0.90"
                  value={anchoP}
                  onFocus={() => setCampoActivo('puertas')}
                  onBlur={() => setCampoActivo(null)}
                  onChange={e => { setAnchoP(e.target.value); reset(); }}
                />
              </div>
            </div>

            {/* Ventanas */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label id="muro-ventanas-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--c-muted)', margin: 0 }}>
                🪟 Ventanas en este muro
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: 4, background: 'var(--c-surface)', border: '1px solid var(--c-border)', color: 'var(--c-text)', cursor: 'pointer' }}
                  onClick={() => { setVentanas('1'); setAltoV('1.20'); setAnchoV('1.20'); reset(); }}
                >
                  1 estándar (1.20×1.20)
                </button>
                {Number(ventanas) > 0 && (
                  <button
                    type="button"
                    className="chip-remove"
                    onClick={() => { setVentanas('0'); reset(); }}
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>

            <div className="form-grid-3" role="group" aria-labelledby="muro-ventanas-label">
              <div className="campo" style={{ margin: 0 }}>
                <label htmlFor="muro-ventanas-cant">Cantidad <span className="unidad">(und)</span></label>
                <input
                  id="muro-ventanas-cant"
                  type="number"
                  inputMode="decimal"
                  placeholder="0"
                  value={ventanas}
                  onFocus={() => setCampoActivo('ventanas')}
                  onBlur={() => setCampoActivo(null)}
                  onChange={e => { setVentanas(e.target.value); reset(); }}
                />
              </div>
              <div className="campo" style={{ margin: 0 }}>
                <label htmlFor="muro-ventanas-alto">Alto <span className="unidad">(m)</span></label>
                <input
                  id="muro-ventanas-alto"
                  type="number"
                  inputMode="decimal"
                  placeholder="1.20"
                  value={altoV}
                  onFocus={() => setCampoActivo('ventanas')}
                  onBlur={() => setCampoActivo(null)}
                  onChange={e => { setAltoV(e.target.value); reset(); }}
                />
              </div>
              <div className="campo" style={{ margin: 0 }}>
                <label htmlFor="muro-ventanas-ancho">Ancho <span className="unidad">(m)</span></label>
                <input
                  id="muro-ventanas-ancho"
                  type="number"
                  inputMode="decimal"
                  placeholder="1.20"
                  value={anchoV}
                  onFocus={() => setCampoActivo('ventanas')}
                  onBlur={() => setCampoActivo(null)}
                  onChange={e => { setAnchoV(e.target.value); reset(); }}
                />
              </div>
            </div>
          </div>
        )}

        {/* ── SECCIÓN COLAPSABLE: AJUSTES AVANZADOS (ESTILO EXACTO A CIMIENTOS) ── */}
        <button type="button" className="avanzado-toggle" onClick={() => setAvanzado(a => !a)}>
          {avanzado ? '▲' : '▼'} Ajustes avanzados
        </button>

        {avanzado && (
          <div style={{ marginTop: 8, padding: '12px', background: 'var(--c-surface2)', borderRadius: 'var(--radius-sm)', border: '1.5px solid var(--c-border)' }}>
            <div className="form-grid-2" style={{ marginBottom: 12 }}>
              <div className="campo" style={{ margin: 0 }}>
                <label htmlFor="muro-mezcla">Proporción mortero <span className="unidad">(1:N)</span></label>
                <input id="muro-mezcla" type="number" inputMode="decimal" placeholder="Usual: 5" value={mezcla} onChange={e => { setMezcla(e.target.value); reset(); }} />
              </div>
              <div className="campo" style={{ margin: 0 }}>
                <label htmlFor="muro-junta">Espesor de junta <span className="unidad">(cm)</span></label>
                <input id="muro-junta" type="number" inputMode="decimal" placeholder="Usual: 1.5" value={junta} onChange={e => { setJunta(e.target.value); reset(); }} />
              </div>
            </div>

            <div className="form-grid-2" style={{ marginBottom: 14 }}>
              <div className="campo" style={{ margin: 0 }}>
                <label htmlFor="muro-des-l">Desperdicio de ladrillo <span className="unidad">(%)</span></label>
                <input id="muro-des-l" type="number" inputMode="decimal" placeholder="Usual: 5" value={desL} onChange={e => { setDesL(e.target.value); reset(); }} />
              </div>
              <div className="campo" style={{ margin: 0 }}>
                <label htmlFor="muro-des-m">Desperdicio de mortero <span className="unidad">(%)</span></label>
                <input id="muro-des-m" type="number" inputMode="decimal" placeholder="Usual: 10" value={desM} onChange={e => { setDesM(e.target.value); reset(); }} />
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--c-border)', paddingTop: 10 }}>
              <div id="muro-ladrillo-medidas" style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--c-muted)', marginBottom: 8 }}>
                Medidas del ladrillo comercial
              </div>
              <div className="form-grid-3" role="group" aria-labelledby="muro-ladrillo-medidas">
                <div className="campo" style={{ margin: 0 }}>
                  <label htmlFor="muro-lb">Largo <span className="unidad">(cm)</span></label>
                  <input id="muro-lb" type="number" inputMode="decimal" placeholder="24" value={lb} onChange={e => { setLb(e.target.value); reset(); }} />
                </div>
                <div className="campo" style={{ margin: 0 }}>
                  <label htmlFor="muro-ab">Ancho <span className="unidad">(cm)</span></label>
                  <input id="muro-ab" type="number" inputMode="decimal" placeholder="13" value={ab} onChange={e => { setAb(e.target.value); reset(); }} />
                </div>
                <div className="campo" style={{ margin: 0 }}>
                  <label htmlFor="muro-hb">Alto <span className="unidad">(cm)</span></label>
                  <input id="muro-hb" type="number" inputMode="decimal" placeholder="9" value={hb} onChange={e => { setHb(e.target.value); reset(); }} />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {error && <div className="aviso bad" style={{ marginBottom: 12 }}><span className="aviso-icon">🔴</span>{error}</div>}

      <button className="btn-primary" onClick={calcular_} disabled={!largo || !alto}>
        Calcular materiales
      </button>

      {resultado && (
        <div style={{ marginTop: 20 }}>
          <Resultado resultado={resultado} idCalc="muros" esEjemplo={esEjemplo} />
        </div>
      )}
    </div>
  );
};
