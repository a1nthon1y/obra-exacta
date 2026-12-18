import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { ProyectoActivoBar } from '../components/ProyectoActivoBar';
import { CalcCimientos } from './CalcCimientos';
import { CalcColumnas } from './CalcColumnas';
import { CalcEscalera } from './CalcEscalera';
import { CalcMuros } from './CalcMuros';
import { CalcVigas, CalcLosa } from './CalcVigasLosa';
import { CalcZapata } from './CalcZapata';
import { Edificio } from './Edificio';

const modo = vi.hoisted(() => ({ esEdificio: false }));

vi.mock('../store/modoEdificio', () => ({
  useModoEdificio: () => ({
    esEdificio: modo.esEdificio,
    proyectoActivo: modo.esEdificio
      ? { id: 'proy-test', nombre: 'Edificio Prueba', pisos: 4, creado: 1 }
      : null,
  }),
}));

const noop = () => {};

const calculadoras = [
  'Muros',
  'Vigas',
  'Losa',
  'Cimientos',
  'Escalera',
  'Columnas',
  'Zapata',
] as const;

function renderCalculadora(nombre: typeof calculadoras[number]): string {
  switch (nombre) {
    case 'Muros': return renderToStaticMarkup(<CalcMuros onBack={noop} />);
    case 'Vigas': return renderToStaticMarkup(<CalcVigas onBack={noop} />);
    case 'Losa': return renderToStaticMarkup(<CalcLosa onBack={noop} />);
    case 'Cimientos': return renderToStaticMarkup(<CalcCimientos onBack={noop} />);
    case 'Escalera': return renderToStaticMarkup(<CalcEscalera onBack={noop} />);
    case 'Columnas': return renderToStaticMarkup(<CalcColumnas onBack={noop} />);
    case 'Zapata': return renderToStaticMarkup(<CalcZapata onBack={noop} />);
  }
}

beforeEach(() => {
  modo.esEdificio = false;
});

describe('coherencia de alcance: casa 1–2 vs Edificio 3–5', () => {
  it('sin proyecto activo las siete calculadoras conservan “Sugiéreme la medida”', () => {
    for (const nombre of calculadoras) {
      const html = renderCalculadora(nombre);
      expect(html, nombre).toContain('Sugiéreme la medida');
      expect(html, nombre).not.toContain('Modo Edificio 3–5: solo metrado con planos.');
    }
  });

  it('con proyecto activo oculta “Sugiéreme la medida” y muestra el aviso de solo metrado', () => {
    modo.esEdificio = true;
    for (const nombre of calculadoras) {
      const html = renderCalculadora(nombre);
      expect(html, nombre).not.toContain('Sugiéreme la medida');
      expect(html, nombre).toContain('Modo Edificio 3–5: solo metrado con planos.');
      expect(html, nombre).toContain('de los planos aprobados por tu ingeniero.');
    }
  });

  it('en modo Edificio bloquea las puertas de sugerencia de Columnas y Zapata', () => {
    modo.esEdificio = true;
    for (const nombre of ['Columnas', 'Zapata'] as const) {
      const html = renderCalculadora(nombre);
      expect(html, nombre).toContain('No sé la medida');
      expect(html, nombre).toContain('No disponible para proyectos de 3–5 pisos');
      expect(html, nombre).toContain('disabled=""');
    }
  });

  it('ProyectoActivoBar indica solo metrado y ofrece salir a modo casa', () => {
    modo.esEdificio = true;
    const html = renderToStaticMarkup(<ProyectoActivoBar />);
    expect(html).toContain('Modo Edificio 3–5 · solo metrado con planos');
    expect(html).toContain('Edificio Prueba · Piso 1 de 4');
    expect(html).toContain('Salir a modo casa');
  });

  it('Edificio aclara que no predimensiona y quita el copy de “calculadoras de casa”', () => {
    const html = renderToStaticMarkup(
      <Edificio onBack={noop} onIrCalculadoras={noop} onVerObra={noop} />,
    );
    expect(html).toContain('Edificio 3–5 pisos · Metrado con planos');
    expect(html).toContain('no predimensiona ni sugiere medidas');
    expect(html).toContain('No predimensionamos edificios de 3–5 pisos');
    expect(html).not.toContain('Para 1–2 pisos usa las calculadoras de casa');
  });

  it('la portada presenta los dos caminos explícitos y el título de Edificio coherente', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('Casa 1–2 pisos · Predimensiona y metra');
    expect(html).toContain('Edificio 3–5 pisos · Metrado con planos');
    expect(html).toContain('Sin predimensionado');
    expect(html).toContain('no predimensiona ni sugiere medidas estructurales para 3–5 pisos');
    expect(html).not.toContain('Para 1–2 pisos usa las calculadoras de casa');
  });
});
