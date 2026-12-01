import { describe, expect, it } from 'vitest';
import VectorSource from 'ol/source/Vector.js';
import Feature from 'ol/Feature.js';
import Point from 'ol/geom/Point.js';
import { removeDrawnFeatures } from './overlay.js';

const taggedFeature = (drawTool) => {
  const feature = new Feature({ geometry: new Point([0, 0]) });
  if (drawTool !== undefined) feature.set('drawTool', drawTool);
  return feature;
};

describe('removeDrawnFeatures', () => {
  it('remueve solo las features dibujadas con las herramientas indicadas', () => {
    const source = new VectorSource();
    const point = taggedFeature('query-point');
    const box = taggedFeature('query-rect');
    const measure = taggedFeature('measure');
    const untagged = taggedFeature(undefined);
    source.addFeatures([point, box, measure, untagged]);

    removeDrawnFeatures(source, ['query-point', 'query-rect']);

    expect(source.getFeatures()).toEqual([measure, untagged]);
  });

  it('borra todas las features de consulta aunque sean de distinto tipo', () => {
    const source = new VectorSource();
    source.addFeatures([taggedFeature('query-point'), taggedFeature('query-rect')]);

    removeDrawnFeatures(source, ['query-point', 'query-rect']);

    expect(source.getFeatures()).toHaveLength(0);
  });

  it('no borra nada cuando la lista de herramientas esta vacia', () => {
    const source = new VectorSource();
    const measure = taggedFeature('measure');
    source.addFeatures([measure]);

    removeDrawnFeatures(source, []);

    expect(source.getFeatures()).toEqual([measure]);
  });
});
