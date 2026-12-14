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

export default function App() {
  const { user, logout } = useAuth();

  // Agent and above can create/edit/delete records; viewer is read-only.
  const canManage = ['admin', 'manager', 'agent'].includes(user?.role);

  return (
    <div className="app">
      <nav className="app-nav">
        <span className="brand">🏠 Real Estate CRM</span>
        <div className="nav-links">
          <NavLink to="/" end>Home</NavLink>
          {user && (
            <>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <NavLink to="/properties">Properties</NavLink>
              <NavLink to="/leads">Leads</NavLink>
              <NavLink to="/leases">Leases</NavLink>
              <NavLink to="/transactions">Transactions</NavLink>
            </>
          )}
          {user ? (
            <>
              <span className="nav-user" title="Current role">
                {user.name} <em>({user.role})</em>
              </span>
              <button className="nav-logout" onClick={logout}>Logout</button>
            </>
          ) : (
            <NavLink to="/login">Sign in</NavLink>
          )}
        </div>
      </nav>

      <RoleSwitcher />

      <RealtimeToasts />

      <main className="app-main">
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
