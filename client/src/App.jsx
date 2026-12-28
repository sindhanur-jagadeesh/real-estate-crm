import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Home from './pages/Home.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import PropertiesPage from './pages/PropertiesPage.jsx';
import NewPropertyPage from './pages/NewPropertyPage.jsx';
import LeadsPage from './pages/LeadsPage.jsx';
import LeasesPage from './pages/LeasesPage.jsx';
import TransactionsPage from './pages/TransactionsPage.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import RoleSwitcher from './components/RoleSwitcher.jsx';
import RealtimeToasts from './components/RealtimeToasts.jsx';

const navLinkClass = ({ isActive }) =>
  `text-sm font-medium transition-colors ${
    isActive ? 'text-sky-400' : 'text-slate-400 hover:text-sky-300'
  }`;

export default function App() {
  const { user, logout } = useAuth();

  // Agent and above can create/edit/delete records; viewer is read-only.
  const canManage = ['admin', 'manager', 'agent'].includes(user?.role);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <nav className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/95 px-6 py-3.5 backdrop-blur">
        <NavLink to="/" className="text-base font-bold tracking-tight text-slate-100 hover:text-sky-300">
          🏠 Real Estate CRM
        </NavLink>
        <div className="flex flex-wrap items-center gap-5">
          <NavLink to="/" end className={navLinkClass}>Home</NavLink>
          {user && (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>Dashboard</NavLink>
              <NavLink to="/properties" className={navLinkClass}>Properties</NavLink>
              <NavLink to="/leads" className={navLinkClass}>Leads</NavLink>
              <NavLink to="/leases" className={navLinkClass}>Leases</NavLink>
              <NavLink to="/transactions" className={navLinkClass}>Transactions</NavLink>
            </>
          )}
          {user ? (
            <div className="flex items-center gap-3 border-l border-slate-700 pl-4">
              <span className="text-sm text-slate-200" title="Current role">
                {user.name} <em className="not-italic capitalize text-sky-400">({user.role})</em>
              </span>
              <button
                type="button"
                onClick={logout}
                className="rounded-md border border-slate-700 px-3 py-1 text-xs font-medium text-slate-300 transition hover:border-rose-400 hover:text-rose-400"
              >
                Logout
              </button>
            </div>
          ) : (
            <NavLink to="/login" className="rounded-md bg-sky-400 px-3.5 py-1.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-300">
              Sign in
            </NavLink>
          )}
        </div>
      </nav>

      <RoleSwitcher />

      <RealtimeToasts />

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
          <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <Register />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/properties"
            element={
              <ProtectedRoute>
                <PropertiesPage editable={canManage} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/properties/new"
            element={
              <ProtectedRoute roles={['admin', 'manager', 'agent']}>
                <NewPropertyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leads"
            element={
              <ProtectedRoute>
                <LeadsPage editable={canManage} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leases"
            element={
              <ProtectedRoute>
                <LeasesPage editable={canManage} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/transactions"
            element={
              <ProtectedRoute>
                <TransactionsPage editable={canManage} />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
