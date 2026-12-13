import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

const getPath = (obj, path) =>
  path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

const setPath = (obj, path, value) => {
  const keys = path.split('.');
  const clone = { ...obj };
  let cur = clone;
  for (let i = 0; i < keys.length - 1; i++) {
    if (cur[keys[i]] == null || typeof cur[keys[i]] !== 'object') {
      cur[keys[i]] = {};
    }
    cur[keys[i]] = { ...cur[keys[i]] };
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = value;
  return clone;
};

/**
 * ResourceManager — a config-driven CRUD page for a resource.
 *
 * Props:
 *   - title: string
 *   - api: resource client from createResourceApi
 *   - columns: [{ field, label, render? }] — how the table renders rows
 *   - fields: [{ name, label, type, options?, optionsFrom?, required?, full? }]
 *       type: text | email | number | date | textarea | select
 *       optionsFrom: { api, labelKey } — load options from another resource
 *   - filters: [{ name, label, options }] — toolbar filter selects
 *   - editable: bool — show create/edit/delete (from RBAC role)
 *   - createLink: string — if set, the "+ New" button becomes a link to this route
 *   - rowActions: (row) => ReactNode | null — extra actions rendered in the actions cell
 *   - refreshTrigger: number — bump to force a re-fetch from outside (e.g. after a row action)
 */
export default function ResourceManager({ title, api, columns, fields, filters = [], editable, createLink, rowActions, refreshTrigger }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [filterVals, setFilterVals] = useState({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [optionMaps, setOptionMaps] = useState({});

  // Load dynamic select options (fields with `optionsFrom`).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const maps = {};
      for (const f of fields) {
        if (f.optionsFrom) {
          try {
            const res = await f.optionsFrom.api.list({ limit: 500 });
            const data = res?.data || [];
            maps[f.name] = new Map(data.map((d) => [d._id, d[f.optionsFrom.labelKey]]));
          } catch {
            maps[f.name] = new Map();
          }
        }
      }
      if (!cancelled) setOptionMaps(maps);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useMemo(() => async () => {
    setLoading(true);
    setError('');
    try {
      const params = { q: q || undefined, ...filterVals };
      const res = await api.list(params);
      setItems(res?.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filterVals, api, refreshTrigger]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    const initial = {};
    fields.forEach((f) => {
      const def = f.options?.find((o) => o.default);
      const value = f.type === 'number' ? '' : def?.value ?? '';
      setPath(initial, f.name, value);
    });
    setEditing(null);
    setForm(initial);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    const initial = {};
    fields.forEach((f) => {
      setPath(initial, f.name, getPath(row, f.name) ?? '');
    });
    setEditing(row);
    setForm(initial);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const setField = (name, value) => setForm((prev) => setPath(prev, name, value));

  const buildPayload = () => {
    const payload = {};
    fields.forEach((f) => {
      const v = getPath(form, f.name);
      if (v === '' || v == null) return;
      if (f.type === 'number') {
        setPath(payload, f.name, Number(v));
      } else {
        setPath(payload, f.name, v);
      }
    });
    return payload;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const payload = buildPayload();
    try {
      if (editing) {
        await api.update(editing._id, payload);
      } else {
        await api.create(payload);
      }
      closeModal();
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Delete this ${title.toLowerCase()}? This cannot be undone.`)) return;
    try {
      await api.remove(row._id);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const displayValue = (field, row) => {
    const value = getPath(row, field.name);
    if (value === undefined || value === null || value === '') return '—';
    if (field.optionsFrom) {
      const label = optionMaps[field.name]?.get(value);
      return label || String(value).slice(0, 8) + '…';
    }
    return value;
  };

  return (
    <section className="page resource-page">
      <div className="resource-head">
        <h1>{title}</h1>
        {editable && (createLink ? (
          <Link to={createLink} className="btn btn-primary">+ New</Link>
        ) : (
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + New
          </button>
        ))}
      </div>

      <div className="toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Search…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {filters.map((f) => (
          <select
            key={f.name}
            className="filter-select"
            value={filterVals[f.name] || ''}
            onChange={(e) =>
              setFilterVals((prev) => ({ ...prev, [f.name]: e.target.value }))
            }
          >
            <option value="">{f.label}: all</option>
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ))}
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      {loading ? (
        <div className="state">Loading…</div>
      ) : items.length === 0 ? (
        <div className="state">No {title.toLowerCase()} found.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.field}>{c.label}</th>
                ))}
                {editable && <th style={{ width: 90 }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row._id}>
                  {columns.map((c) => {
                    const field = fields.find((f) => f.name === c.field);
                    return (
                      <td key={c.field}>
                        {c.render ? c.render(row) : displayValue(field, row)}
                      </td>
                    );
                  })}
                  {editable && (
                    <td>
                      <div className="row-actions">
                        {rowActions && rowActions(row)}
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(row)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm danger" onClick={() => handleDelete(row)}>
                          Del
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{editing ? 'Edit' : 'New'} {title.slice(0, -1)}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={closeModal}>
                ✕
              </button>
            </div>
            <form className="modal-body" onSubmit={handleSubmit}>
              <div className="form-grid">
                {fields.map((f) => (
                  <label key={f.name} className={`field ${f.full ? 'field-full' : ''}`}>
                    <span className="field-label">
                      {f.label}
                      {f.required && <em> *</em>}
                    </span>
                    {f.type === 'select' ? (
                      <select
                        className="field-input"
                        value={getPath(form, f.name) ?? ''}
                        onChange={(e) => setField(f.name, e.target.value)}
                        required={f.required}
                      >
                        <option value="">Select…</option>
                        {(f.options || []).map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : f.type === 'textarea' ? (
                      <textarea
                        className="field-input"
                        value={getPath(form, f.name) ?? ''}
                        onChange={(e) => setField(f.name, e.target.value)}
                        rows={3}
                      />
                    ) : (
                      <input
                        className="field-input"
                        type={f.type || 'text'}
                        value={getPath(form, f.name) ?? ''}
                        onChange={(e) => setField(f.name, e.target.value)}
                        required={f.required}
                        step={f.type === 'number' ? 'any' : undefined}
                      />
                    )}
                  </label>
                ))}
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editing ? 'Save changes' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
