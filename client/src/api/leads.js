import { createResourceApi } from './resource.js';

export const leadsApi = {
  ...createResourceApi('/leads'),
  accept: (id) =>
    fetch(`/api/leads/${id}/accept`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' }
    }).then(async (res) => {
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
    })
};
