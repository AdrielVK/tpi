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
      createElement('button', {
        onClick: () => onQuery({ mode: 'bbox', extent4326: [-60, -28, -58, -26] }),
      }, 'Consultar área de prueba'),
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
  localStorage.clear();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(createElement(App)));
});

async function markLayer(label) {
  const option = [...container.querySelectorAll('.query-layer-option')].find((entry) => entry.textContent.trim() === label);
  expect(option).toBeDefined();
  await act(async () => option.querySelector('input').click());
}

describe('consultas de múltiples capas', () => {
  it.each(['Consultar ubicación de prueba', 'Consultar área de prueba'])('consulta las capas marcadas en paralelo (%s)', async (button) => {
    let finishRoad;
    const roadResponse = new Promise((resolve) => { finishRoad = resolve; });
    const fetchMock = vi.fn((url) => {
      const layer = new URL(url).searchParams.get('typeName');
      if (layer === 'sig:red_vial') return roadResponse;
      return Promise.resolve({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [{ id: 'localidades.1', properties: {} }] }) });
    });
    vi.stubGlobal('fetch', fetchMock);
    await markLayer('Localidades');
    await click(button);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('localidades.1');
    expect(container.querySelectorAll('.spinner')).toHaveLength(1);
    const params = fetchMock.mock.calls.map(([url]) => new URL(url).searchParams);
    expect(params.map((entry) => entry.get('typeName'))).toEqual(['sig:red_vial', 'sig:localidades']);
    expect(params[0].get('maxFeatures')).toBe('200');

    await act(async () => finishRoad({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [{ id: 'red_vial.1', properties: {} }] }) }));
    expect(container.querySelectorAll('.query-result-group')).toHaveLength(2);
    expect(container.querySelectorAll('.result-title')).toHaveLength(2);
    expect(JSON.parse(localStorage.getItem('meridiano-query-layers'))).toEqual(['red_vial', 'localidades']);
    await click('Limpiar');
    expect(container.querySelectorAll('.query-result-group')).toHaveLength(0);
    expect(clearQuery).toHaveBeenCalledOnce();
  });

  it('conserva los resultados de las demás capas si una falla', async () => {
    vi.stubGlobal('fetch', vi.fn((url) => {
      if (new URL(url).searchParams.get('typeName') === 'sig:red_vial') return Promise.reject(new Error('Fallo de red'));
      return Promise.resolve({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [{ id: 'localidades.1', properties: {} }] }) });
    }));
    await markLayer('Localidades');
    await click('Consultar ubicación de prueba');
    expect(container.querySelector('[role="alert"]').textContent).toContain('Fallo de red');
    expect(container.querySelector('.result-title').textContent).toBe('localidades.1');
  });

  it('deshabilita la consulta cuando no hay capas marcadas', async () => {
    await click('Desmarcar todas');
    const queryTools = [...container.querySelectorAll('.tool-btn')].slice(0, 2);
    expect(queryTools.every((button) => button.disabled)).toBe(true);
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it('actualiza una observación consultada y solo la elimina tras confirmación', async () => {
  const feature = {
    id: 'observaciones.7',
    properties: { nombre: 'Inspección inicial' },
    geometry: { type: 'Point', coordinates: [-59, -27] },
  };
  const transactionResponse = (operation) => ({ ok: true, text: async () =>
    `<wfs:TransactionResponse xmlns:wfs="http://www.opengis.net/wfs"><wfs:TransactionSummary><wfs:total${operation}>1</wfs:total${operation}></wfs:TransactionSummary></wfs:TransactionResponse>`,
  });
  const fetchMock = vi.fn(async (url, options) => {
    if (options?.method === 'POST') {
      return transactionResponse(options.body.includes('<wfs:Update') ? 'Updated' : 'Deleted');
    }
    const params = new URL(url).searchParams;
    if (params.get('request') === 'DescribeFeatureType') {
      return { ok: true, text: async () => '<schema targetNamespace="http://sig.local"/>' };
    }
    const features = params.get('typeName') === 'sig:observaciones' ? [feature] : [];
    return { ok: true, json: async () => ({ type: 'FeatureCollection', features }) };
  });
  vi.stubGlobal('fetch', fetchMock);
  await markLayer('Observaciones (capa editable)');
  await click('Consultar ubicación de prueba');
  await click('Editar');
  const name = container.querySelector('[role="dialog"] input[placeholder^="Ej.: Puente"]');
  expect(name.value).toBe('Inspección inicial');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(name, 'Inspección revisada');
    name.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await click('Guardar observación');
  expect(container.querySelector('.result-table').textContent).toContain('Inspección revisada');
  const posts = () => fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST');
  expect(posts()[0][1].body).toContain('fid="observaciones.7"');

  await click('Eliminar');
  await click('Cancelar');
  expect(posts()).toHaveLength(1);
  await click('Eliminar');
  await click('Eliminar observación');
  expect(posts()[1][1].body).toContain('fid="observaciones.7"');
  expect(container.querySelector('.result-title')).toBeNull();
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
