import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DATOS_CASA_INICIAL } from '../config/casa';
import { catalogoMuros, crearModelo } from '../engine/modelo/geometria';
import { metrarModelo } from '../engine/modelo/metrar';
import { predimensionarModelo } from '../engine/modelo/predimensionar';
import { ModeloIsometrico3D } from './ModeloIsometrico3D';
import { PlanoEstructural2D } from './PlanoEstructural2D';
import { ModeloResumen } from './ModeloResumen';
import { ModeloMetrado } from './ModeloMetrado';
import { ModeloFicha } from './ModeloFicha';
import { ModeloWhatIf } from './ModeloWhatIf';
import { fichaElemento } from './fichaModelo';
import { ModeloWizard } from '../pages/ModeloWizard';
import { EditorMuros } from './EditorMuros';

function ejemplo() {
  const modelo = crearModelo({
    ...DATOS_CASA_INICIAL,
    largo: 8,
    ancho: 10,
    pisos: 2,
    escalera: true,
  });
  return { modelo, resultado: predimensionarModelo(modelo) };
}

describe('vistas del modelo de casa', () => {
  it('renderiza la planta 2D sin coordenadas inválidas', () => {
    const { modelo, resultado } = ejemplo();
    const html = renderToStaticMarkup(
      <PlanoEstructural2D modelo={modelo} resultado={resultado} onSeleccion={() => {}} />,
    );

    expect(html).toContain('PLANTA ESTRUCTURAL');
    expect(html).toContain('toca un elemento para ver su ficha');
    expect(html).toContain('ORIENTATIVO');
    expect(html).toContain('ESC');
    expect(html).not.toContain('NaN');
  });

  it('renderiza el volumen 3D con niveles y leyenda', () => {
    const { modelo, resultado } = ejemplo();
    const html = renderToStaticMarkup(
      <ModeloIsometrico3D modelo={modelo} resultado={resultado} />,
    );

    expect(html).toContain('VOLUMEN ESQUEMÁTICO');
    expect(html).toContain('AZOTEA');
    expect(html).toContain('Altura exagerada');
    expect(html).not.toContain('NaN');
  });

  it('permite seleccionar y resalta un elemento en el volumen 3D', () => {
    const { modelo, resultado } = ejemplo();
    const viga = resultado.vigas[0];
    const html = renderToStaticMarkup(
      <ModeloIsometrico3D
        modelo={modelo}
        resultado={resultado}
        seleccion={{ tipo: 'viga', id: viga.vigaId }}
        onSeleccion={() => {}}
      />,
    );

    expect(html).toContain('Toca un elemento para ver su ficha');
    expect(html).toContain('role="button"');
    expect(html).toContain('stroke="#e0f2fe"');
    expect(html).not.toContain('NaN');
  });

  it('renderiza el panel ¿qué cambia si…? con la comparación base', () => {
    const modelo = crearModelo(DATOS_CASA_INICIAL);
    const resultado = predimensionarModelo(modelo);
    const html = renderToStaticMarkup(
      <ModeloWhatIf datos={modelo.datos} resultado={resultado} />,
    );

    expect(html).toContain('¿Qué cambia si…?');
    expect(html).toContain('Un piso más');
    expect(html).toContain('Carga de servicio total');
    expect(html).toContain('ORIENTATIVO');
    expect(html).not.toContain('NaN');
  });

  it('renderiza el resumen con medidas y sello de revisión', () => {
    const { modelo, resultado } = ejemplo();
    const html = renderToStaticMarkup(
      <ModeloResumen
        datos={DATOS_CASA_INICIAL}
        modelo={modelo}
        resultado={resultado}
        onIrCalculadoras={() => {}}
        onAbrirEdificio={() => {}}
      />,
    );

    expect(html).toContain('Medidas que salen del modelo');
    expect(html).toContain('Densidad de muros');
    expect(html).toContain('Revisión del modelo');
    expect(html).toContain('ORIENTATIVO');
    expect(html).toContain('Copiar datos para mi ingeniero');
  });

  it('renderiza el metrado con partidas, supuestos y acciones', () => {
    const { modelo, resultado } = ejemplo();
    const metrado = metrarModelo(modelo, resultado);
    const html = renderToStaticMarkup(
      <ModeloMetrado
        datos={modelo.datos}
        resultado={resultado}
        metrado={metrado}
        agregado={false}
        onAgregar={() => {}}
        onVerObra={() => {}}
        onDescargarPdf={() => {}}
      />,
    );

    expect(html).toContain('Metrado que sale del modelo');
    expect(html).toContain('Losas aligeradas');
    expect(html).toContain('Cimentación');
    expect(html).toContain('Supuestos del metrado');
    expect(html).toContain('Agregar metrado a Mi obra');
    expect(html).toContain('Descargar PDF con supuestos');
    expect(html).not.toContain('NaN');
  });

  it('pausa el metrado y el PDF cuando el modelo está desactualizado', () => {
    const { modelo, resultado } = ejemplo();
    const metrado = metrarModelo(modelo, resultado);
    const html = renderToStaticMarkup(
      <ModeloMetrado
        datos={modelo.datos}
        resultado={resultado}
        metrado={metrado}
        agregado={false}
        desactualizado
        onAgregar={() => {}}
        onVerObra={() => {}}
        onDescargarPdf={() => {}}
      />,
    );

    expect(html).toContain('Metrado del último modelo válido');
    expect(html).toContain('disabled=""');
  });

  it('dibuja el croquis del editor de muros con tramos activos e inactivos', () => {
    const catalogo = catalogoMuros(DATOS_CASA_INICIAL);
    const html = renderToStaticMarkup(
      <EditorMuros
        catalogo={catalogo}
        omitidos={[catalogo[0].vigaId]}
        vanos={{}}
        sistema="confinada"
        onCambio={() => {}}
      />,
    );

    expect(html).toContain('editor-muros-croquis');
    expect(html).toContain('tramo-activo');
    expect(html).toContain('tramo-inactivo');
    expect(html).not.toContain('NaN');
  });

  it('renderiza la ficha del elemento seleccionado', () => {
    const { modelo, resultado } = ejemplo();
    const ficha = fichaElemento(modelo, resultado, {
      tipo: 'viga',
      id: resultado.vigas[0].vigaId,
    });
    expect(ficha).not.toBeNull();

    const html = renderToStaticMarkup(
      <ModeloFicha
        ficha={ficha!}
        resultado={resultado}
        onCerrar={() => {}}
        onAbrirCalculadora={() => {}}
      />,
    );

    expect(html).toContain('Solera de confinamiento');
    expect(html).toContain('Abrir calculadora de vigas');
    expect(html).toContain('Regla aplicada');
    expect(html).not.toContain('NaN');
  });

  it('renderiza el wizard de entrada con sus cuatro pasos', () => {
    const html = renderToStaticMarkup(
      <ModeloWizard
        casaInicial={DATOS_CASA_INICIAL}
        onComplete={() => {}}
        onCancel={() => {}}
        onAbrirTablero={() => {}}
      />,
    );

    expect(html).toContain('Predimensiona mi casa');
    expect(html).toContain('Paso 1 de 4');
    expect(html).toContain('Tu casa');
    expect(html).toContain('Continuar');
    expect(html).toContain('Prefiero llenar el tablero completo');
    expect(html).not.toContain('NaN');
  });
});
