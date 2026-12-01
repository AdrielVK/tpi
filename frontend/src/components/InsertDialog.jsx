import { useState } from 'react';
import { X } from 'lucide-react';
import { INSERT_LAYER } from '../config.js';

export default function InsertDialog({ draft, onCancel, onSubmit, submitting, error }) {
  const editing = Boolean(draft.featureId);
  const deleting = draft.deleting;
  const [form, setForm] = useState({
    nombre: draft.properties?.nombre ?? '',
    categoria: draft.properties?.categoria ?? '',
    descripcion: draft.properties?.descripcion ?? '',
    lon: String(draft.lon ?? ''),
    lat: String(draft.lat ?? ''),
  });

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = (event) => {
    event.preventDefault();
    if (deleting) {
      onSubmit();
      return;
    }
    if (!form.nombre.trim()) return;
    onSubmit({
      nombre: form.nombre.trim(),
      categoria: form.categoria.trim(),
      descripcion: form.descripcion.trim(),
      lon: Number.parseFloat(form.lon),
      lat: Number.parseFloat(form.lat),
    });
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <form
        className="modal glass glass--opaque"
        role="dialog"
        aria-modal="true"
        aria-labelledby="insert-title"
        onSubmit={handleSubmit}
      >
        <div className="modal-head">
          <div>
            <h2 id="insert-title" className="modal-title">
              {deleting ? 'Eliminar observación' : editing ? 'Editar observación' : 'Nueva observación'}
            </h2>
            {!deleting && <p className="modal-sub">
              Se guarda por WFS-T en la capa editable <code>ign250.{INSERT_LAYER}</code>.
            </p>}
          </div>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Cerrar" disabled={submitting}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {deleting ? (
          <p>¿Querés eliminar definitivamente <strong>{draft.properties?.nombre || draft.featureId}</strong>?</p>
        ) : <>
          {editing ? (
            <div className="observation-coordinates">
              <label className="field">
                Longitud
                <input type="number" min="-180" max="180" step="any" required value={form.lon} onChange={update('lon')} />
              </label>
              <label className="field">
                Latitud
                <input type="number" min="-90" max="90" step="any" required value={form.lat} onChange={update('lat')} />
              </label>
            </div>
          ) : <dl className="coords">
            <dt>Longitud</dt>
            <dd>{draft.lon.toFixed(6)}</dd>
            <dt>Latitud</dt>
            <dd>{draft.lat.toFixed(6)}</dd>
          </dl>}

          <label className="field">
            Nombre *
            <input
              required
              autoFocus
              maxLength={100}
              value={form.nombre}
              onChange={update('nombre')}
              placeholder="Ej.: Puente sobre el río Negro"
            />
          </label>

          <label className="field">
            Categoría
            <input
              list="categorias"
              maxLength={50}
              value={form.categoria}
              onChange={update('categoria')}
              placeholder="Ej.: puente, obra, población"
            />
            <datalist id="categorias">
              <option value="puente" />
              <option value="obra" />
              <option value="poblacion" />
              <option value="hidrografia" />
              <option value="otro" />
            </datalist>
          </label>

          <label className="field">
            Descripción
            <textarea
              rows={3}
              maxLength={500}
              value={form.descripcion}
              onChange={update('descripcion')}
              placeholder="Detalle de la observación"
            />
          </label>
        </>}

        {error && <p className="error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={submitting} autoFocus={deleting}>
            Cancelar
          </button>
          <button type="submit" className={deleting ? 'btn btn--danger' : 'btn btn--primary'} disabled={submitting || (!deleting && !form.nombre.trim())}>
            {deleting ? (submitting ? 'Eliminando…' : 'Eliminar observación') : (submitting ? 'Guardando…' : 'Guardar observación')}
          </button>
        </div>
      </form>
    </div>
  );
}
