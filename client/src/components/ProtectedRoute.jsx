import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Route guard — renders children only for authenticated users.
 * Optionally restricts to a set of roles via `roles` prop.
 */
export default function ProtectedRoute({ children, roles }) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return <div className="page"><p>Loading…</p></div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="page">
        <h1>403 — Forbidden</h1>
        <p>Your role ({user.role}) cannot access this page.</p>
      </div>
    );
  }

  return children;
}
