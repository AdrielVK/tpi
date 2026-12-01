import { memo } from 'react';
import { Loader2, Pencil, SearchX, Trash2 } from 'lucide-react';
import { INSERT_LAYER, LAYERS, queryLayerColor } from '../config.js';
import { summarizeProperties } from '../lib/geo.js';

const MAX_ROWS = 60;

const labelFor = (id) => LAYERS.find((layer) => layer.id === id)?.label ?? id;

/** Tabla de atributos de la consulta gráfica actual. */
function LayerResults({ results, onEdit, onDelete }) {
  if (results.loading) {
    return (
      <div className="spinner">
        <Loader2 size={16} aria-hidden="true" />
        Consultando…
      </div>
    );
  }

  if (results.error) {
    return <p className="error" role="alert">Error al consultar: {results.error}</p>;
  }

  const features = results.geojson?.features ?? [];
  if (features.length === 0) {
    return (
      <div className="empty-state">
        <SearchX size={26} aria-hidden="true" />
        <p>Sin resultados en {labelFor(results.layer)} para el área consultada.</p>
      </div>
    );
  }

  return (
    <div>
      {features.length === 200 && <p className="legend-note">Se alcanzó el límite de 200 entidades. Consultá un área más pequeña para reducir los resultados.</p>}
      <ol className="result-list">
        {features.slice(0, MAX_ROWS).map((feature, index) => (
          <li key={feature.id ?? index} className="result-card">
            <div className="result-title">{feature.id ?? `feature ${index + 1}`}</div>
            <table className="result-table">
              <tbody>
                {summarizeProperties(feature.properties).map((prop) => (
                  <tr key={prop.key}>
                    <th scope="row">{prop.key}</th>
                    <td>{prop.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {results.layer === INSERT_LAYER && typeof feature.id === 'string' && (
              <div className="observation-actions">
                <button type="button" className="btn btn--sm" onClick={() => onEdit(feature)}><Pencil size={13} aria-hidden="true" /> Editar</button>
                <button type="button" className="btn btn--sm btn--danger" onClick={() => onDelete(feature)}><Trash2 size={13} aria-hidden="true" /> Eliminar</button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {features.length > MAX_ROWS && (
        <p className="legend-note">
          Mostrando {MAX_ROWS} de {features.length} resultados.
        </p>
      )}
    </div>
  );
}

function ResultsPanel({ results, onZoom, onEdit, onDelete }) {
  if (!results) {
    return <div className="empty-state"><SearchX size={26} aria-hidden="true" /><p>Marcá capas y consultá por punto o por área para ver sus atributos.</p></div>;
  }
  const total = results.reduce((count, group) => count + (group.geojson?.features?.length ?? 0), 0);
  return (
    <div className="query-results">
      <div className="result-head"><span><strong className="mono">{total}</strong> entidades · {results.length} {results.length === 1 ? 'capa' : 'capas'}</span>
        {total > 0 && <button type="button" className="btn btn--sm" onClick={onZoom}>Zoom</button>}
      </div>
      {results.map((group) => (
        <details className="query-result-group" key={group.layer} open>
          <summary><span className="query-color" style={{ backgroundColor: queryLayerColor(group.layer) }} aria-hidden="true" /><span>{labelFor(group.layer)}</span><span className="panel-count">{group.loading ? '…' : group.error ? 'Error' : group.geojson.features.length}</span></summary>
          <div className="query-result-body"><LayerResults results={group} onEdit={onEdit} onDelete={onDelete} /></div>
        </details>
      ))}
    </div>
  );
}

export default memo(ResultsPanel);
