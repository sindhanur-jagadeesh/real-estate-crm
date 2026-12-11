// Tiny fetch wrapper that always sends cookies (JWT auth cookie).
// Shared by all resource API clients.
async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...options
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }

  return data;
}

/**
 * createResourceApi — builds the standard CRUD client for a resource
 * mounted at a given base path (e.g. '/properties').
 */
export function createResourceApi(basePath) {
  const qs = (params = {}) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') search.set(k, v);
    });
    const s = search.toString();
    return s ? `?${s}` : '';
  };

  return {
    list: (params) => request(`${basePath}${qs(params)}`),
    getById: (id) => request(`${basePath}/${id}`),
    create: (data) =>
      request(basePath, { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) =>
      request(`${basePath}/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id) => request(`${basePath}/${id}`, { method: 'DELETE' })
  };
}

export function unwrap(res) {
  return res?.data;
}
