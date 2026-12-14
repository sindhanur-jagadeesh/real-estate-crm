import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { propertiesApi } from '../api/properties.js';
import { leadsApi } from '../api/leads.js';
import { leasesApi } from '../api/leases.js';
import { transactionsApi } from '../api/transactions.js';

const CARDS = [
  { key: 'property', label: 'Properties', icon: '🏠', api: propertiesApi },
  { key: 'lead', label: 'Leads', icon: '👤', api: leadsApi },
  { key: 'lease', label: 'Leases', icon: '📄', api: leasesApi },
  { key: 'transaction', label: 'Transactions', icon: '💰', api: transactionsApi }
];

const ACTION_LABELS = { created: 'added', updated: 'updated', deleted: 'deleted' };
const RESOURCE_LABELS = {
  property: 'Property',
  lead: 'Lead',
  lease: 'Lease',
  transaction: 'Transaction'
};

function describeEvent(event) {
  const [resource, action] = event.split('.');
  return `${RESOURCE_LABELS[resource] || resource} ${ACTION_LABELS[action] || action}`;
}

function timeAgo(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const { connected, events } = useSocket();
  const [health, setHealth] = useState(null);
  const [counts, setCounts] = useState({});

  const loadCounts = useCallback(async () => {
    const next = {};
    await Promise.all(
      CARDS.map(async ({ key, api }) => {
        try {
          const res = await api.list({ limit: 1 });
          next[key] = res?.count ?? '—';
        } catch {
          next[key] = '—';
        }
      })
    );
    setCounts(next);
  }, []);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then(setHealth)
      .catch(() => setHealth({ status: 'unreachable' }));
    loadCounts();
  }, [loadCounts]);

  // Re-fetch counts whenever a realtime change arrives.
  useEffect(() => {
    if (events.length > 0) loadCounts();
  }, [events, loadCounts]);

  return (
    <section className="page">
      <div className="resource-head">
        <h1>Dashboard</h1>
        <span className={`socket-badge ${connected ? 'online' : 'offline'}`}>
          {connected ? '● Live' : '○ Offline'}
        </span>
      </div>

      {user && (
        <p>
          Signed in as <strong>{user.name}</strong> — role:{' '}
          <strong>{user.role}</strong>
        </p>
      )}

      <div className="kpi-grid">
        {CARDS.map(({ key, label, icon }) => (
          <div key={key} className="kpi-card">
            <span className="kpi-icon">{icon}</span>
            <div>
              <div className="kpi-value">{counts[key] ?? '…'}</div>
              <div className="kpi-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-cols">
        <div className="panel">
          <h3>Realtime activity</h3>
          {events.length === 0 ? (
            <p className="muted">No live changes yet. Try adding or editing a record in another tab.</p>
          ) : (
            <ul className="activity-list">
              {events.slice(0, 10).map((e, i) => (
                <li key={`${e.ts}-${i}`}>
                  <span className="activity-event">{describeEvent(e.event)}</span>
                  <span className="activity-time">{timeAgo(e.ts)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel">
          <h3>API health</h3>
          <p className="muted">{health ? JSON.stringify(health) : 'Checking…'}</p>
        </div>
      </div>
    </section>
  );
}
