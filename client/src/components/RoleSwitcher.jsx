import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

const ROLES = [
  { value: 'admin', label: 'Admin' },
  { value: 'manager', label: 'Manager' },
  { value: 'agent', label: 'Agent' },
  { value: 'viewer', label: 'Viewer' }
];

/**
 * RoleSwitcher — DEV utility.
 * Lets you switch the active role (re-issues JWT on the backend) to
 * preview the app from each role's perspective.
 */
export default function RoleSwitcher() {
  const { user, switchRole } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  if (!user) return null;

  async function handleSwitch(e) {
    const role = e.target.value;
    if (role === user.role) return;
    setBusy(true);
    setMessage('');
    setIsError(false);
    try {
      await switchRole(role);
      setMessage(`Switched to ${role}`);
    } catch (err) {
      setIsError(true);
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2.5 border-b border-slate-800/80 bg-slate-900/60 px-6 py-2 text-xs"
      title="Dev utility: preview the app as another role"
    >
      <span className="font-medium text-slate-400">Role switcher (dev):</span>
      <select
        value={user.role}
        onChange={handleSwitch}
        disabled={busy}
        className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100 focus:border-sky-400 focus:outline-none disabled:opacity-60"
      >
        {ROLES.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </select>
      {message && (
        <span className={isError ? 'text-rose-400' : 'text-emerald-400'}>{message}</span>
      )}
    </div>
  );
}
