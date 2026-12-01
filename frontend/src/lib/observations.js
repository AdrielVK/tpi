import { buildDeleteXml, buildInsertXml, buildUpdateXml, parseTransactionSummary } from './wfs.js';

function readXml(text) {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  const exception = xml.getElementsByTagNameNS('*', 'ExceptionText')[0]
    ?? xml.getElementsByTagNameNS('*', 'ServiceException')[0];
  if (exception) throw new Error(exception.textContent.trim());
  if (xml.getElementsByTagName('parsererror').length) {
    throw new Error('GeoServer devolvió una respuesta XML inválida.');
  }
  return xml;
}

async function requestXml(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  if (!response.ok && !text.trim().startsWith('<')) {
    throw new Error(`GeoServer respondió HTTP ${response.status}. Revisá la conexión y las credenciales.`);
  }
  const xml = readXml(text);
  if (!response.ok) throw new Error(`GeoServer respondió HTTP ${response.status}.`);
  return { xml, text };
}

async function transactObservation({ baseUrl, workspace, layer, authorization, ...data }, buildXml) {
  const wfsUrl = `${baseUrl}/${workspace}/wfs`;
  const describeUrl = new URL(wfsUrl);
  describeUrl.search = new URLSearchParams({
    service: 'WFS', version: '2.0.0', request: 'DescribeFeatureType', typeNames: `${workspace}:${layer}`,
  }).toString();
  const { xml: schema } = await requestXml(describeUrl, {
    headers: { Authorization: authorization },
  });
  const namespace = schema.documentElement.getAttribute('targetNamespace');
  if (!namespace) throw new Error('GeoServer no informó el namespace de la capa editable.');

  const body = buildXml({ workspace, namespace, layer, ...data });
  const { text } = await requestXml(wfsUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml;charset=UTF-8', Authorization: authorization },
    body,
  });
  return parseTransactionSummary(text);
}

export async function saveObservation(options) {
  const { featureId, lon, lat } = options;
  if (!Number.isFinite(lon) || Math.abs(lon) > 180 || !Number.isFinite(lat) || Math.abs(lat) > 90) {
    throw new Error('Ingresá una longitud entre -180 y 180 y una latitud entre -90 y 90.');
  }
  if (featureId !== undefined) {
    const summary = await transactObservation(options, buildUpdateXml);
    if (summary?.updated !== 1) throw new Error('GeoServer no confirmó la modificación de la observación.');
    return;
  }
  const summary = await transactObservation(options, buildInsertXml);
  if (summary?.inserted !== 1) throw new Error('GeoServer no confirmó el alta de la observación.');
}

export async function deleteObservation(options) {
  const summary = await transactObservation(options, buildDeleteXml);
  if (summary?.deleted !== 1) throw new Error('GeoServer no confirmó la eliminación de la observación.');
}
