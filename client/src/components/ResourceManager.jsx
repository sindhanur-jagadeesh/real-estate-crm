import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSocket } from '../context/SocketContext.jsx';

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
 *   - resource: string — realtime event prefix (e.g. 'property', 'lead')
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
export default function ResourceManager({
  title,
  resource,
  api,
  columns,
  fields,
  filters = [],
  editable,
  createLink,
  rowActions,
  refreshTrigger
}) {
  const { events } = useSocket();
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
  const [optionLists, setOptionLists] = useState({});

  // Load dynamic select options (fields with `optionsFrom`).
  const loadOptions = useCallback(async () => {
    const maps = {};
    const lists = {};
    await Promise.all(
      fields
        .filter((f) => f.optionsFrom)
        .map(async (f) => {
          try {
            const res = await f.optionsFrom.api.list({ limit: 500 });
            const data = res?.data || [];
            maps[f.name] = new Map(data.map((d) => [d._id, d[f.optionsFrom.labelKey]]));
            lists[f.name] = data.map((d) => ({
              value: d._id,
              label: d[f.optionsFrom.labelKey] || String(d._id).slice(0, 8)
            }));
          } catch {
            maps[f.name] = new Map();
            lists[f.name] = [];
          }
        })
    );
    setOptionMaps(maps);
    setOptionLists(lists);
  }, [fields]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  // Refresh dynamic options whenever the create/edit modal opens so new records appear immediately.
  useEffect(() => {
    if (modalOpen) {
      loadOptions();
    }
  }, [modalOpen, loadOptions]);

  const load = useCallback(async () => {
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
  }, [q, filterVals, api]);

  useEffect(() => {
    load();
  }, [load, refreshTrigger]);

  // Re-fetch when a realtime Socket.IO event arrives for this resource.
  const latestEvent = events[0];
  useEffect(() => {
    if (!latestEvent || !resource) return;
    if (latestEvent.event.startsWith(`${resource}.`)) {
      load();
    }
  }, [latestEvent, resource, load]);

  // Allow closing the modal with the Escape key.
  useEffect(() => {
    if (!modalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
        setEditing(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const openCreate = () => {
    let initial = {};
    fields.forEach((f) => {
      const def = f.options?.find((o) => o.default);
      const value = f.type === 'number' ? '' : def?.value ?? '';
      initial = setPath(initial, f.name, value);
    });
    setEditing(null);
    setForm(initial);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    let initial = {};
    fields.forEach((f) => {
      const raw = getPath(row, f.name);
      const value = f.type === 'date' && raw ? String(raw).slice(0, 10) : raw ?? '';
      initial = setPath(initial, f.name, value);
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
    let payload = {};
    fields.forEach((f) => {
      const v = getPath(form, f.name);
      if (v === '' || v == null) return;
      payload = setPath(payload, f.name, f.type === 'number' ? Number(v) : v);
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
    if (!window.confirm(`Delete this ${title.slice(0, -1).toLowerCase()}? This cannot be undone.`)) return;
    try {
      await api.remove(row._id);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const displayValue = (field, colField, row) => {
    const value = getPath(row, colField);
    if (value === undefined || value === null || value === '') return '—';
    if (field?.optionsFrom) {
      const label = optionMaps[field.name]?.get(value);
      return label || `${String(value).slice(0, 8)}…`;
    }
    return value;
  };

  const inputClass =
    'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400';

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-100">{title}</h1>
        {editable &&
          (createLink ? (
            <Link
              to={createLink}
              className="rounded-lg bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-300"
            >
              + New
            </Link>
          ) : (
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-300"
            >
              + New
            </button>
          ))}
      </div>

      <div className="flex flex-wrap gap-2.5">
        <input
          type="search"
          placeholder="Search…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none"
        />
        {filters.map((f) => (
          <select
            key={f.name}
            value={filterVals[f.name] || ''}
            onChange={(e) =>
              setFilterVals((prev) => ({ ...prev, [f.name]: e.target.value }))
            }
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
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

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">Loading…</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 py-12 text-center text-sm text-slate-400">
          No {title.toLowerCase()} found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80 text-left text-xs font-semibold uppercase tracking-wider text-slate-400">
                {columns.map((c) => (
                  <th key={c.field} className="px-4 py-3">
                    {c.label}
                  </th>
                ))}
                {editable && <th className="w-40 px-4 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {items.map((row) => (
                <tr key={row._id} className="transition hover:bg-slate-800/40">
                  {columns.map((c) => {
                    const field = fields.find((f) => f.name === c.field);
                    return (
                      <td key={c.field} className="px-4 py-3 text-slate-200">
                        {c.render ? c.render(row) : displayValue(field, c.field, row)}
                      </td>
                    );
                  })}
                  {editable && (
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {rowActions && rowActions(row)}
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="rounded-md border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-sky-400 hover:text-sky-300"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(row)}
                          className="rounded-md border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-rose-400 hover:text-rose-400"
                        >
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
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/75 px-4 py-12 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h3 className="text-lg font-semibold text-slate-100">
                {editing ? 'Edit' : 'New'} {title.slice(0, -1)}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-md px-2 py-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>
            <form className="p-5" onSubmit={handleSubmit}>
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.map((f) => {
                  const selectOptions = f.optionsFrom ? optionLists[f.name] || [] : f.options || [];
                  return (
                    <label
                      key={f.name}
                      className={`flex flex-col gap-1.5 text-xs font-medium text-slate-400 ${
                        f.full ? 'sm:col-span-2' : ''
                      }`}
                    >
                      <span>
                        {f.label}
                        {f.required && <em className="not-italic text-rose-400"> *</em>}
                      </span>
                      {f.type === 'select' ? (
                        <select
                          className={inputClass}
                          value={getPath(form, f.name) ?? ''}
                          onChange={(e) => setField(f.name, e.target.value)}
                          required={f.required}
                        >
                          <option value="">Select…</option>
                          {selectOptions.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      ) : f.type === 'textarea' ? (
                        <textarea
                          className={inputClass}
                          value={getPath(form, f.name) ?? ''}
                          onChange={(e) => setField(f.name, e.target.value)}
                          rows={3}
                        />
                      ) : (
                        <input
                          className={inputClass}
                          type={f.type || 'text'}
                          value={getPath(form, f.name) ?? ''}
                          onChange={(e) => setField(f.name, e.target.value)}
                          required={f.required}
                          step={f.type === 'number' ? 'any' : undefined}
                        />
                      )}
                    </label>
                  );
                })}
              </div>
              <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition hover:border-slate-500 hover:text-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-sky-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-300 disabled:opacity-60"
                >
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
