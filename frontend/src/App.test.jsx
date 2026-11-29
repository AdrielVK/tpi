// @vitest-environment jsdom
import { act, createElement, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

const { clearQuery } = vi.hoisted(() => ({ clearQuery: vi.fn() }));

vi.mock('./components/MapView.jsx', () => ({
  default: function MapStub({ onMapReady, onQuery, onMeasure }) {
    useEffect(() => {
      onMapReady({ clearQuery });
    }, [onMapReady]);
    return createElement('div', null,
      createElement('button', {
        onClick: () => onQuery({ mode: 'point', point4326: [-59, -27] }),
      }, 'Consultar ubicación de prueba'),
      createElement('button', { onClick: () => onMeasure(123) }, 'Agregar medición de prueba'),
    );
  },
}));

let container;
let root;

async function click(text) {
  const button = [...container.querySelectorAll('button')].find((entry) => entry.textContent.trim() === text);
  expect(button, `Botón ${text}`).toBeDefined();
  await act(async () => button.click());
}

beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  clearQuery.mockClear();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(createElement(App)));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe('limpieza de consultas', () => {
  it('quita los resultados y el dibujo de consulta y conserva las mediciones', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ type: 'FeatureCollection', features: [{ id: 'red_vial.1', properties: {} }] }),
    }));
    await click('Consultar ubicación de prueba');
    await click('Agregar medición de prueba');
    expect(container.querySelector('.result-title')?.textContent).toBe('red_vial.1');

    const resultsSection = container.querySelector('.result-title').closest('.section');
    const clear = [...resultsSection.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Limpiar');
    await act(async () => clear.click());

    expect(clearQuery).toHaveBeenCalledOnce();
    expect(container.querySelector('.result-title')).toBeNull();
    expect(container.querySelector('.measure-list')?.textContent).toContain('123 m');
  });

  it('descarta una respuesta que llega después de limpiar', async () => {
    let finishResponse;
    const json = new Promise((resolve) => { finishResponse = resolve; });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => json });
    vi.stubGlobal('fetch', fetchMock);
    await click('Consultar ubicación de prueba');
    await click('Limpiar');

    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    await act(async () => {
      finishResponse({ type: 'FeatureCollection', features: [{ id: 'red_vial.1', properties: {} }] });
    });
    expect(container.querySelector('.result-title')).toBeNull();
    expect(container.querySelector('.spinner')).toBeNull();
  });
});
