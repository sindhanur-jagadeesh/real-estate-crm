import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then(setHealth)
      .catch(() => setHealth({ status: 'unreachable' }));
  }, []);

  return (
    <section className="page">
      <h1>Dashboard</h1>
      {user && (
        <p>
          Signed in as <strong>{user.name}</strong> — role:{' '}
          <strong>{user.role}</strong>
        </p>
      )}
      <p>API health: {health ? JSON.stringify(health) : 'Checking…'}</p>
    </section>
  );
}
