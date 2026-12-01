/**
 * Utilitario de la capa vectorial de dibujo del usuario.
 *
 * Cada feature dibujada en el mapa se etiqueta con la propiedad `drawTool`
 * (el id de la herramienta que la creo, p. ej. 'query-point', 'measure').
 * Asi cada accion de limpieza puede borrar solo lo suyo sin arrastrar los
 * trazos de otras herramientas.
 */

/** Elimina de la fuente las features dibujadas con alguna de las herramientas dadas. */
export function removeDrawnFeatures(source, tools) {
  if (!source || tools.length === 0) return;
  const targets = new Set(tools);
  for (const feature of source.getFeatures().slice()) {
    if (targets.has(feature.get('drawTool'))) {
      source.removeFeature(feature);
    }
  }
}
