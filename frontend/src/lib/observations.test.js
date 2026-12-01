// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveObservation } from './observations.js';

const input = {
  baseUrl: 'http://localhost/geoserver', workspace: 'sig', layer: 'observaciones',
  authorization: 'Basic prueba', properties: { nombre: 'Inspección', categoria: 'obra' }, lon: -59, lat: -27,
};
const success = '<wfs:TransactionResponse xmlns:wfs="http://www.opengis.net/wfs"><wfs:TransactionSummary><wfs:totalInserted>1</wfs:totalInserted></wfs:TransactionSummary></wfs:TransactionResponse>';
const response = (text, status = 200) => ({ ok: status === 200, status, text: async () => text });

afterEach(() => vi.unstubAllGlobals());

describe('alta de observaciones', () => {
  it.each(['http://sig', 'http://sig.local'])('usa el namespace publicado por cada servidor (%s)', async (namespace) => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response(`<schema targetNamespace="${namespace}"/>`))
      .mockResolvedValueOnce(response(success));
    vi.stubGlobal('fetch', fetchMock);
    await saveObservation(input);

    expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('request')).toBe('DescribeFeatureType');
    const [url, options] = fetchMock.mock.calls[1];
    expect(url).toBe('http://localhost/geoserver/sig/wfs');
    expect(options.headers.Authorization).toBe(input.authorization);
    expect(options.body).toContain(`xmlns:sig="${namespace}"`);
    expect(options.body).toContain('<gml:pos>-27 -59</gml:pos>');
  });

  it('muestra la excepción de GeoServer aunque la respuesta HTTP sea 200', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(response('<schema targetNamespace="http://sig"/>'))
      .mockResolvedValueOnce(response('<ows:ExceptionReport xmlns:ows="http://www.opengis.net/ows"><ows:Exception><ows:ExceptionText>observaciones is read-only</ows:ExceptionText></ows:Exception></ows:ExceptionReport>')));
    await expect(saveObservation(input)).rejects.toThrow('observaciones is read-only');
  });

  it('detiene el alta si el servidor no informa un namespace', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response('<schema/>'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(saveObservation(input)).rejects.toThrow('namespace');
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('informa un fallo de autenticación', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response('', 401)));
    await expect(saveObservation(input)).rejects.toThrow('HTTP 401');
  });
});
