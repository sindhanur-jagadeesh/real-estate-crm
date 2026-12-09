import { useEffect, useState } from 'react';

export default function Dashboard() {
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
      <p>API health: {health ? JSON.stringify(health) : 'Checking…'}</p>
    </section>
  );
}
