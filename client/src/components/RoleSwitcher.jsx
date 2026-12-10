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

  if (!user) return null;

  async function handleSwitch(e) {
    const role = e.target.value;
    if (role === user.role) return;
    setBusy(true);
    setMessage('');
    try {
      await switchRole(role);
      setMessage(`Switched to ${role}`);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="role-switcher" title="Dev utility: preview the app as another role">
      <span className="role-switcher-label">👤 Role:</span>
      <select value={user.role} onChange={handleSwitch} disabled={busy}>
        {ROLES.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </select>
      {message && <span className="role-switcher-msg">{message}</span>}
    </div>
  );
}
