import { useState } from 'react';
import { Search } from 'lucide-react';
import { LAYERS, queryLayerColor } from '../config.js';

export default function QueryLayerPicker({ selected, visible, onChange }) {
  const [search, setSearch] = useState('');
  const term = search.trim().toLocaleLowerCase('es');
  const matches = LAYERS.filter((layer) => layer.label.toLocaleLowerCase('es').includes(term));

  return (
    <fieldset className="query-layer-picker">
      <legend>Capas de consulta <span className="panel-count">{selected.length}</span></legend>
      <div className="search-field">
        <Search size={15} aria-hidden="true" />
        <input className="search" type="search" placeholder="Buscar capa…" aria-label="Buscar capas para consultar" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      <div className="query-layer-actions">
        <button type="button" className="btn btn--sm" onClick={() => onChange(LAYERS.filter((layer) => visible[layer.id]).map((layer) => layer.id))}>Marcar visibles</button>
        <button type="button" className="btn btn--sm btn--ghost" onClick={() => onChange([])}>Desmarcar todas</button>
      </div>
      <div className="query-layer-list">
        {matches.map((layer) => (
          <label key={layer.id} className="query-layer-option">
            <input type="checkbox" checked={selected.includes(layer.id)} onChange={(event) => onChange(event.target.checked ? [...selected, layer.id] : selected.filter((id) => id !== layer.id))} />
            <span className="query-color" style={{ backgroundColor: queryLayerColor(layer.id) }} aria-hidden="true" />
            <span>{layer.label}</span>
          </label>
        ))}
        {!matches.length && <p className="hint">No hay capas que coincidan.</p>}
      </div>
      {!selected.length && <p className="hint">Marcá al menos una capa para consultar.</p>}
    </fieldset>
  );
}
