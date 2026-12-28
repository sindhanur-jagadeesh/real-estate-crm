import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const FEATURES = [
  {
    icon: '🔐',
    title: 'JWT Auth & RBAC',
    description: 'Role-based guards for admin, manager, agent, and viewer with a dev role-switcher.'
  },
  {
    icon: '⚡',
    title: 'Workflow Automation',
    description: 'Accepting a lead automatically creates dependent Lease and Transaction records.'
  },
  {
    icon: '🧙',
    title: '5-Step Listing Wizard',
    description: 'Zod step validation with localStorage draft recovery for interrupted sessions.'
  },
  {
    icon: '📊',
    title: 'Live KPI Analytics',
    description: 'Socket.IO realtime sync paired with MongoDB aggregation pipelines for weekly KPIs.'
  }
];

export default function Home() {
  const { user } = useAuth();

  return (
    <section className="space-y-10">
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-8 sm:p-10">
        <span className="inline-flex rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-300">
          Full-Stack Real Estate CRM
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-100 sm:text-4xl">
          Manage listings, leads, leases & revenue in real time
        </h1>
        <p className="mt-3 max-w-2xl text-slate-400">
          Built with Node.js, Express, React, MongoDB, Socket.IO, JWT, and Tailwind CSS.
          Automate lead-to-lease workflows, recover drafts effortlessly, and monitor weekly KPIs live.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {user ? (
            <>
              <Link
                to="/dashboard"
                className="rounded-lg bg-sky-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-300"
              >
                Open Dashboard
              </Link>
              <Link
                to="/properties/new"
                className="rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-100 transition hover:border-sky-400 hover:text-sky-300"
              >
                + New Property Listing
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg bg-sky-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-300"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-100 transition hover:border-sky-400 hover:text-sky-300"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="text-2xl">{f.icon}</div>
            <h2 className="mt-3 text-base font-semibold text-slate-100">{f.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{f.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
