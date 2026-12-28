import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { propertiesApi } from '../api/properties.js';
import { leadsApi } from '../api/leads.js';
import { leasesApi } from '../api/leases.js';
import { transactionsApi } from '../api/transactions.js';
import { analyticsApi } from '../api/analytics.js';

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

const inr = (v) => (v == null ? '—' : `₹${Number(v).toLocaleString('en-IN')}`);

const MAX_BARS = 10;

export default function Dashboard() {
  const { user } = useAuth();
  const { connected, events } = useSocket();
  const [health, setHealth] = useState(null);
  const [counts, setCounts] = useState({});
  const [analytics, setAnalytics] = useState(null);
  const [analyticsError, setAnalyticsError] = useState('');

  const loadCounts = useCallback(async () => {
    const next = {};
    await Promise.all(
      CARDS.map(async ({ key, api }) => {
        try {
          const res = await api.list({ limit: 1 });
          next[key] = res?.total ?? res?.count ?? '—';
        } catch {
          next[key] = '—';
        }
      })
    );
    setCounts(next);
  }, []);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsError('');
    try {
      const res = await analyticsApi.kpis();
      setAnalytics(res?.data || null);
    } catch (err) {
      setAnalyticsError(err.message);
    }
  }, []);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then(setHealth)
      .catch(() => setHealth({ status: 'unreachable' }));
    loadCounts();
    loadAnalytics();
  }, [loadCounts, loadAnalytics]);

  // Re-fetch counts + analytics whenever a realtime change arrives.
  useEffect(() => {
    if (events.length > 0) {
      loadCounts();
      loadAnalytics();
    }
  }, [events, loadCounts, loadAnalytics]);

  const trend = analytics?.revenueTrend?.slice(0, MAX_BARS).reverse() || [];
  const maxRevenue = trend.reduce((m, t) => Math.max(m, t.revenue), 1);
  const conversion = analytics?.conversion;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">Dashboard</h1>
          {user && (
            <p className="mt-1 text-sm text-slate-400">
              Signed in as <strong className="text-slate-200">{user.name}</strong> — role:{' '}
              <strong className="capitalize text-sky-400">{user.role}</strong>
            </p>
          )}
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
            connected
              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
              : 'border-rose-500/30 bg-rose-500/15 text-rose-400'
          }`}
        >
          {connected ? '● Live' : '○ Offline'}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CARDS.map(({ key, label, icon }) => (
          <div
            key={key}
            className="flex items-center gap-4 rounded-xl border border-slate-800 bg-slate-900 p-5"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-2xl">
              {icon}
            </span>
            <div>
              <div className="text-2xl font-bold text-slate-100">{counts[key] ?? '…'}</div>
              <div className="text-xs font-medium text-slate-400">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {analyticsError && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {analyticsError}
        </div>
      )}

      {analytics && (
        <>
          {/* Weekly revenue trend */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
              Weekly revenue trend
            </h3>
            {trend.length === 0 ? (
              <p className="text-sm text-slate-500">No completed transactions yet.</p>
            ) : (
              <div className="flex h-44 items-end gap-2 pt-2">
                {trend.map((t) => (
                  <div
                    key={t.label}
                    className="flex min-w-0 flex-1 flex-col justify-end gap-1.5"
                    title={`${t.label} — ${inr(t.revenue)}`}
                  >
                    <div className="flex h-32 items-end overflow-hidden rounded-t-md bg-slate-950/70">
                      <div
                        className="min-h-[4px] w-full rounded-t-md bg-gradient-to-b from-sky-400 to-sky-600 transition-all"
                        style={{ height: `${Math.max(4, (t.revenue / maxRevenue) * 100)}%` }}
                      />
                    </div>
                    <span className="truncate text-center text-[11px] text-slate-400">
                      W{t.week}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {/* Lead conversion */}
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 lg:col-span-2">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
                Lead conversion
              </h3>
              <div className="pb-4 text-center">
                <div className="text-4xl font-extrabold text-sky-400">
                  {conversion?.conversionRate ?? '—'}
                  <span className="ml-0.5 text-xl font-semibold text-slate-400">%</span>
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  {conversion?.accepted ?? 0} of {conversion?.total ?? 0} leads accepted
                </p>
              </div>
              {conversion?.bySource?.length > 0 && (
                <ul className="divide-y divide-slate-800 border-t border-slate-800 text-sm">
                  {conversion.bySource.map((s) => (
                    <li key={s.source} className="flex items-center justify-between py-2.5">
                      <span className="text-slate-200">{s.source}</span>
                      <span className="text-xs font-medium text-slate-400">
                        {s.accepted}/{s.total} ({s.conversionRate}%)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Listing popularity */}
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
                Popular listings
              </h3>
              {!analytics.listingPopularity?.length ? (
                <p className="text-sm text-slate-500">No leads linked to properties yet.</p>
              ) : (
                <ol className="divide-y divide-slate-800 text-sm">
                  {analytics.listingPopularity.map((p) => (
                    <li key={p.propertyId} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="truncate font-medium text-slate-100">{p.title}</span>
                      <span className="whitespace-nowrap text-xs font-semibold text-sky-400">
                        {p.leads} leads
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 lg:col-span-2">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Realtime activity
          </h3>
          {events.length === 0 ? (
            <p className="text-sm text-slate-500">
              No live changes yet. Try adding or editing a record in another tab.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800 text-sm">
              {events.slice(0, 10).map((e, i) => (
                <li key={`${e.ts}-${i}`} className="flex items-center justify-between gap-3 py-2">
                  <span className="font-medium text-slate-200">{describeEvent(e.event)}</span>
                  <span className="text-xs text-slate-500">{timeAgo(e.ts)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
            API health
          </h3>
          <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-400">
            {health ? JSON.stringify(health, null, 2) : 'Checking…'}
          </pre>
        </div>
      </div>
    </section>
  );
}
