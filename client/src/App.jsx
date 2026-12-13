import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { Loading } from './components.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Resources from './pages/Resources.jsx';
import Incidents from './pages/Incidents.jsx';

function Shell({ children }) {
  const { user, logout } = useAuth();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">CloudLens</div>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/resources">Resources</NavLink>
          <NavLink to="/incidents">Incidents</NavLink>
        </nav>
        <div className="sidebar-foot">
          <span>{user.name}</span>
          <button className="link" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}

export default function App() {
  const { user, loading, sessionError, restoreSession } = useAuth();
  if (loading) return <div className="center-screen"><Loading /></div>;
  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<Login sessionError={sessionError} onRetry={restoreSession} />} />
      </Routes>
    );
  }
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/resources" element={<Resources />} />
        <Route path="/incidents" element={<Incidents />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
