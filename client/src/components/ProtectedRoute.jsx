import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Route guard — renders children only for authenticated users.
 * Optionally restricts to a set of roles via `roles` prop.
 */
export default function ProtectedRoute({ children, roles }) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        Loading…
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-8 text-center">
        <h1 className="text-2xl font-bold text-rose-300">403 — Forbidden</h1>
        <p className="mt-2 text-sm text-slate-300">
          Your role (<span className="font-semibold capitalize">{user.role}</span>) cannot access this page.
        </p>
      </div>
    );
  }

  return children;
}
