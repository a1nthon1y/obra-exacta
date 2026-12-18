import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useObraStore } from '../store/obraStore';
import { CASA_EJEMPLO, DATOS_CASA_INICIAL } from '../config/casa';
import { catalogoMuros, crearModelo } from '../engine/modelo/geometria';
import { predimensionarModelo } from '../engine/modelo/predimensionar';
import { metrarModelo } from '../engine/modelo/metrar';
import { ViewerShell } from '../components/ViewerShell';
import { ModeloTablero } from '../components/ModeloTablero';
import { PlanoEstructural2D } from '../components/PlanoEstructural2D';
import { ModeloIsometrico3D } from '../components/ModeloIsometrico3D';
import { ModeloResumen } from '../components/ModeloResumen';
import { ModeloMetrado } from '../components/ModeloMetrado';
import { ModeloFicha } from '../components/ModeloFicha';
import { ModeloWhatIf } from '../components/ModeloWhatIf';
import {
  aBorrador,
  catalogoMurosDesdeBorrador,
  desdeBorrador,
} from '../components/modeloVista';
import type { BorradorCasa } from '../components/modeloVista';
import { fichaElemento } from '../components/fichaModelo';
import type { SeleccionElemento } from '../components/fichaModelo';
import type { PrecargaCalculadora } from '../engine/modelo/precarga';
import type { EtapaId } from '../config/etapas';
import { totalizarObra } from '../store/totalizar';
import { exportarReportePdf } from '../utils/exportarPdf';

interface Props {
  onBack: () => void;
  onIrCalculadoras: () => void;
  onAbrirEdificio: () => void;
  onIrMiObra: () => void;
  onAbrirCalculadora: (id: EtapaId, precarga: PrecargaCalculadora) => void;
  /** Borrador recibido al saltar desde el wizard para no perder lo escrito. */
  borradorInicial?: BorradorCasa;
  onBorradorInicialAplicado?: () => void;
}

type Vista = '2d' | '3d';

/**
 * Página del modelo de casa completa (F2/F3).
 *
 * El tablero escribe el borrador; solo cuando el borrador es válido se guarda
 * en `obraStore` y se recalcula el modelo. El plano, el 3D y el metrado leen el
 * mismo objeto `ModeloEstructural`; no hay una segunda fuente de verdad.
 */
export const ModeloCasa: React.FC<Props> = ({
  onBack,
  onIrCalculadoras,
  onAbrirEdificio,
  onIrMiObra,
  onAbrirCalculadora,
  borradorInicial,
  onBorradorInicialAplicado,
}) => {
  const casaGuardada = useObraStore(s => s.casa);
  const setCasa = useObraStore(s => s.setCasa);
  const setContexto = useObraStore(s => s.setContexto);
  const reemplazarPartidasModelo = useObraStore(s => s.reemplazarPartidasModelo);

  const [borrador, setBorrador] = useState<BorradorCasa>(
    () => borradorInicial ?? aBorrador(casaGuardada),
  );
  const [vista, setVista] = useState<Vista>('2d');
  const [metradoAgregado, setMetradoAgregado] = useState(false);
  const [seleccion, setSeleccion] = useState<SeleccionElemento | null>(null);
  const fichaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (borradorInicial) onBorradorInicialAplicado?.();
    // Solo al montar: el borrador inicial se consume una vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parseo = useMemo(() => desdeBorrador(borrador), [borrador]);
  // Mientras el usuario borra un campo, el visor conserva el último modelo
  // válido para no desaparecer. El tablero muestra el error para corregirlo.
  const datos = parseo.datos ?? casaGuardada;
  const modeloDesactualizado = parseo.datos === undefined;

  const { modelo, resultado, errorModelo } = useMemo(() => {
    try {
      const modeloCalculado = crearModelo(datos);
      return {
        modelo: modeloCalculado,
        resultado: predimensionarModelo(modeloCalculado),
        errorModelo: '',
      };
    } catch (error) {
      return {
        modelo: null,
        resultado: null,
        errorModelo: error instanceof Error ? error.message : 'No se pudo generar el modelo con estos datos.',
      };
    }
  }, [datos]);

  // Si el modelo cambia, el metrado que vive en Mi obra queda obsoleto: hay
  // que volver a agregarlo para actualizar las partidas.
  useEffect(() => {
    setMetradoAgregado(false);
  }, [modelo, resultado]);

  const metrado = useMemo(() => {
    if (!modelo || !resultado) return null;
    return metrarModelo(modelo, resultado);
  }, [modelo, resultado]);

  const catalogo = useMemo(() => {
    // Usa la geometría del borrador aunque un vano esté fuera de rango; si la
    // base aún no es válida (campo vacío), conserva el catálogo del último
    // modelo válido para que el editor no desaparezca.
    const delBorrador = catalogoMurosDesdeBorrador(borrador);
    if (delBorrador.length > 0) return delBorrador;
    try {
      return catalogoMuros(datos);
    } catch {
      return [];
    }
  }, [borrador, datos]);

  const ficha = useMemo(() => {
    if (!modelo || !resultado || !seleccion) return null;
    return fichaElemento(modelo, resultado, seleccion);
  }, [modelo, resultado, seleccion]);

  // En móvil la ficha queda después del visor; al tocar un elemento llevamos
  // la vista a la ficha para que el clic tenga respuesta visible.
  useEffect(() => {
    if (!ficha || typeof window === 'undefined') return;
    if (typeof window.matchMedia !== 'function') return;
    if (!window.matchMedia('(max-width: 1023px)').matches) return;
    fichaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [ficha, seleccion]);

  function actualizar(cambio: Partial<BorradorCasa>) {
    const cambiaSistema = cambio.sistema !== undefined && cambio.sistema !== borrador.sistema;
    const cambiaPanos = (cambio.nPanosX !== undefined && cambio.nPanosX !== borrador.nPanosX)
      || (cambio.nPanosY !== undefined && cambio.nPanosY !== borrador.nPanosY);
    const nuevo = {
      ...borrador,
      ...cambio,
      ...(cambiaSistema || cambiaPanos ? { murosOmitidos: [], murosVanos: {} } : {}),
    };
    setBorrador(nuevo);
    const parseado = desdeBorrador(nuevo);
    if (parseado.datos) setCasa(parseado.datos);
  }

  function confirmarReemplazo(mensaje: string): boolean {
    if (typeof window === 'undefined' || typeof window.confirm !== 'function') return true;
    return window.confirm(mensaje);
  }

  function cargarEjemplo() {
    if (!confirmarReemplazo(
      'Esto reemplazará tus datos actuales por una casa de ejemplo de 2 pisos. ¿Continuar?',
    )) return;
    setBorrador(aBorrador(CASA_EJEMPLO));
    setCasa(CASA_EJEMPLO);
    setMetradoAgregado(false);
  }

  function restablecer() {
    if (!confirmarReemplazo(
      'Esto reemplazará tus medidas, muros, vanos y suelo por los datos iniciales. ¿Continuar?',
    )) return;
    setBorrador(aBorrador(DATOS_CASA_INICIAL));
    setCasa(DATOS_CASA_INICIAL);
    setMetradoAgregado(false);
  }

  function agregarMetrado() {
    if (!metrado || modeloDesactualizado) return;
    const ahora = Date.now();
    reemplazarPartidasModelo(metrado.partidas.map((partida, indice) => ({
      id: `modelo-${partida.id}`,
      titulo: partida.titulo,
      detalle: partida.detalle,
      resultado: partida.resultado,
      timestamp: ahora + indice,
    })));
    setMetradoAgregado(true);
  }

  function descargarPdfMetrado() {
    if (!metrado || !resultado || modeloDesactualizado) return;
    let totalTramosMuro = catalogo.length;
    try {
      totalTramosMuro = catalogoMuros(datos).length;
    } catch {
      // Conserva la longitud del catálogo visible si los datos no se pueden leer.
    }
    const { lineas } = totalizarObra(metrado.partidas, {});
    exportarReportePdf({
      titulo: `Metrado orientativo — ${datos.nombre}`,
      etapasStr: metrado.partidas
        .map(partida => `${partida.titulo} (${partida.detalle})`)
        .join(' · '),
      items: lineas.map(linea => ({
        nombre: linea.nombre,
        cantidad: linea.cantidad,
        unidad: linea.unidad,
        desglose: linea.desglose,
      })),
      pasos: [
        `Modelo: ${datos.nombre}, ${datos.pisos} piso(s), ${datos.largo} × ${datos.ancho} m, ${datos.nPanosX}×${datos.nPanosY} paños.`,
        `Sistema: ${datos.sistema === 'confinada' ? 'albañilería confinada' : 'pórticos'}; f'c = ${datos.fc} kg/cm²; zona sísmica ${datos.zonaSismica}.`,
        `Muros: ${resultado.muros.length}/${totalTramosMuro} tramos activos; vanos declarados ${resultado.muros.reduce((s, m) => s + m.vano, 0).toFixed(2)} m; azotea ${datos.azoteaTransitable ? 'transitable (200 kg/m²)' : 'no transitable (100 kg/m²)'}.`,
        ...metrado.supuestos,
        ...metrado.avisos,
        'Este PDF sale sin precios: el presupuesto se arma en Mi obra con tus precios y el metrado agregado.',
      ],
    });
  }

  function prepararContexto(luzSeleccionada?: number) {
    if (!modelo) return;

    const luzMayor = modelo.planta.panos.reduce(
      (mayor, pano) => Math.max(mayor, pano.anchoX, pano.anchoY),
      0,
    );
    const luz = Math.max(1, Number((luzSeleccionada ?? luzMayor).toFixed(2)));

    setContexto({
      pisos: modelo.datos.pisos,
      sistema: modelo.datos.sistema,
      luz,
      alturaPiso: modelo.datos.alturaPiso,
      suelo: modelo.datos.suelo === 'manual' ? 'intermedio' : modelo.datos.suelo,
      ...(modelo.datos.pa !== undefined ? { pa: modelo.datos.pa } : {}),
      planta: {
        largo: modelo.datos.largo,
        ancho: modelo.datos.ancho,
        nPanosX: modelo.datos.nPanosX,
        nPanosY: modelo.datos.nPanosY,
      },
    });
  }

  function usarEnCalculadoras() {
    prepararContexto();
    onIrCalculadoras();
  }

  function abrirCalculadoraElemento(id: EtapaId, luz: number, precarga: PrecargaCalculadora) {
    prepararContexto(luz);
    onAbrirCalculadora(id, precarga);
  }

  return (
    <div className="page">
      <div className="calc-header">
        <button className="btn-back" onClick={onBack} aria-label="Volver al inicio">←</button>
        <div>
          <div className="calc-title">🏡 Modelo de mi casa</div>
          <div className="form-hint" style={{ marginTop: 2 }}>
            Losa → vigas → columnas / muros → cimentación
          </div>
        </div>
      </div>

      <div className="sugerir-card modelo-entrada" style={{ marginBottom: 14 }}>
        <div className="sugerir-head">
          <div>
            <div className="sugerir-title">De la planta al modelo completo</div>
            <div className="sugerir-sub">
              Ajusta las medidas y mira cómo se conectan losa, vigas, columnas, muros y cimentación.
              Es una vista orientativa para una casa de 1–2 pisos.
            </div>
          </div>
          <span className="sugerir-beta">ORIENTATIVO</span>
        </div>
        <div className="modelo-entrada-flujo">
          <span><b>1</b> Losa</span> →
          <span><b>2</b> Vigas</span> →
          <span><b>3</b> Columnas y muros</span> →
          <span><b>4</b> Cimentación</span>
        </div>
        <div className="form-hint">
          El plano 2D, el volumen 3D y el metrado salen del mismo modelo. Las cantidades se
          convierten en partidas que puedes llevar a Mi obra.
        </div>
        {modelo && resultado && (
          <div className="modelo-atajo-metrado">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                document.getElementById('modelo-metrado')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              ⬇️ Ir al metrado y PDF
            </button>
          </div>
        )}
      </div>

      <div className="modelo-grid">
        <div className="modelo-col modelo-col-form">
          <ModeloTablero
            borrador={borrador}
            errores={parseo.errores}
            onCambio={actualizar}
            onEjemplo={cargarEjemplo}
            onRestablecer={restablecer}
            catalogo={catalogo}
          />
        </div>

        <div className="modelo-col modelo-col-visual">
          {modelo && resultado && modeloDesactualizado && (
            <div className="aviso warn modelo-desactualizado" role="status">
              <span className="aviso-icon">⏳</span>
              <div>
                <strong>Estás viendo el último modelo válido.</strong>
                <div style={{ marginTop: 3 }}>
                  Corrige los datos marcados en el tablero para recalcular el plano, el resumen y
                  el metrado. El metrado y el PDF quedan en pausa hasta que el modelo esté al día.
                </div>
              </div>
            </div>
          )}
          {modelo && resultado ? (
            <ViewerShell
              icon="🏗️"
              titulo="Modelo estructural"
              tabs={[
                { id: '2d', label: 'Planta 2D' },
                { id: '3d', label: 'Volumen 3D' },
              ]}
              tab={vista}
              onTab={id => setVista(id as Vista)}
              badges={[
                { id: 'sello', icon: '⚠️', label: 'Sello', value: 'ORIENTATIVO', tone: 'amber' },
              ]}
            >
              {vista === '2d'
                ? (
                  <PlanoEstructural2D
                    modelo={modelo}
                    resultado={resultado}
                    seleccion={seleccion}
                    onSeleccion={setSeleccion}
                  />
                )
                : (
                  <ModeloIsometrico3D
                    modelo={modelo}
                    resultado={resultado}
                    seleccion={seleccion}
                    onSeleccion={setSeleccion}
                  />
                )}
            </ViewerShell>
          ) : (
            <div className="aviso bad">
              <span className="aviso-icon">⚠️</span>
              <div>
                <strong>No se pudo generar el modelo.</strong>
                <div style={{ marginTop: 4 }}>{errorModelo}</div>
              </div>
            </div>
          )}

          <div className="sugerir-card" style={{ marginTop: 14 }}>
            <div className="sugerir-title" style={{ fontSize: '0.86rem' }}>Cómo leer el modelo</div>
            <div className="form-hint" style={{ marginTop: 6, lineHeight: 1.55 }}>
              <b>Planta 2D:</b> ejes, paños de losa, dirección de viguetas, vigas, columnas, muros
              con huecos de vanos, cimentación y escalera. Las cotas están en metros.<br />
              <b>Volumen 3D:</b> el mismo modelo en isométrico. La altura está exagerada 1.6× para
              que se lea la estructura; no es una perspectiva a escala. Toca una losa, viga,
              columna, muro, cimiento o la escalera para abrir su ficha.
            </div>
          </div>
        </div>

        <div className="modelo-col modelo-col-resumen">
          {modelo && resultado ? (
            <>
              <ModeloResumen
                datos={datos}
                modelo={modelo}
                resultado={resultado}
                onIrCalculadoras={usarEnCalculadoras}
                onAbrirEdificio={onAbrirEdificio}
              />
              {ficha && (
                <div ref={fichaRef} style={{ marginTop: 14 }}>
                  <ModeloFicha
                    ficha={ficha}
                    resultado={resultado}
                    onCerrar={() => setSeleccion(null)}
                    onAbrirCalculadora={id => abrirCalculadoraElemento(id, ficha.luzSugerida, ficha.precarga)}
                  />
                </div>
              )}
            </>
          ) : (
            <div className="aviso warn">
              <span className="aviso-icon">✏️</span>
              <div>Corrige los datos del tablero para volver a calcular el resumen.</div>
            </div>
          )}
        </div>
      </div>

      {metrado && resultado && (
        <div id="modelo-metrado">
          <ModeloMetrado
            datos={datos}
            resultado={resultado}
            metrado={metrado}
            agregado={metradoAgregado}
            desactualizado={modeloDesactualizado}
            onAgregar={agregarMetrado}
            onVerObra={onIrMiObra}
            onDescargarPdf={descargarPdfMetrado}
          />
        </div>
      )}

      {modelo && resultado && (
        <ModeloWhatIf datos={modelo.datos} resultado={resultado} />
      )}
    </div>
  );
};
