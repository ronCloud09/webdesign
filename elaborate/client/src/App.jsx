import { useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes, Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from './api';
import { AuthCtx } from './auth.jsx';
import { DataProvider, ToastProvider } from './ui.jsx';
import { RoomProvider } from './room.jsx';
import { ReportProvider } from './report.jsx';
import { Icon } from './icons.jsx';
import Home from './pages/Home.jsx';
import Equipment from './pages/Equipment.jsx';
import EquipmentDetail from './pages/EquipmentDetail.jsx';
import Reports from './pages/Reports.jsx';
import LabMap from './pages/LabMap.jsx';
import Admin from './pages/Admin.jsx';
import Login from './pages/Login.jsx';

export { useAuth } from './auth.jsx';

// Old links keep working: /reports/new opens the report dialog; /equipment/:id/inspect opens the inspection dialog
const ReportRedirect = () => { const [sp] = useSearchParams(), id = sp.get('equipment') || ''; return <Navigate replace to={id ? '/equipment/' + id : '/reports'} state={{ openReport: id }} />; };
const InspectRedirect = () => <Navigate replace to={`/equipment/${useParams().id}?inspect=1`} />;

// Account button: the log-out and theme options live inside this menu
function UserMenu({ user, theme, onToggleTheme, onLogout }) {
  const [open, setOpen] = useState(false), ref = useRef();
  useEffect(() => {
    if (!open) return;
    const away = e => { if (!ref.current?.contains(e.target)) setOpen(false); }, esc = e => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus(); } };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <div className="usermenu" ref={ref}>
      <button className="who-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="avatar" aria-hidden="true"><Icon name="user" size={18} /></span>
        <span className="who"><span><b>{user.fullName}</b><small>{user.role}</small></span></span><Icon name="chevron" size={16} />
      </button>
      {open && <div className="menu" role="menu">
        <div className="menu-head"><b>{user.fullName}</b><small>{user.email}</small></div>
        <button role="menuitem" className="menu-item" onClick={() => { onToggleTheme(); setOpen(false); }}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />Switch to {next} theme</button>
        <button role="menuitem" className="menu-item danger" onClick={() => { setOpen(false); onLogout(); }}><Icon name="logout" size={17} />Log out</button>
      </div>}
    </div>
  );
}

const NAV = [['/', 'Home', 'home', true], ['/map', 'Lab Map', 'map'], ['/equipment', 'Equipment', 'monitor'], ['/reports', 'Reports', 'clipboard']];

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [online, setOnline] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('theme', theme); }, [theme]);
  const login = ({ token, user }) => { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); setUser(user); };
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); };
  useEffect(() => { window.addEventListener('auth:expired', logout); return () => window.removeEventListener('auth:expired', logout); }, []);
  useEffect(() => { const ping = () => api('/health').then(() => setOnline(true)).catch(() => setOnline(false)); ping(); const t = setInterval(ping, 30000); return () => clearInterval(t); }, []);
  const isAdmin = user?.role === 'admin', next = theme === 'dark' ? 'light' : 'dark', toggleTheme = () => setTheme(next);
  // Nothing is shown (and no data is requested) until the visitor has logged in
  if (!user) return <AuthCtx.Provider value={{ user, login, logout }}><Login theme={theme} onToggleTheme={toggleTheme} /></AuthCtx.Provider>;
  return (
    <AuthCtx.Provider value={{ user, login, logout }}>
      <ToastProvider><DataProvider><RoomProvider><ReportProvider>
        <a className="skip" href="#main">Skip to content</a>
        <header className="topbar">
          <Link to="/" className="brand"><span className="brand-mark" aria-hidden="true"><Icon name="monitor" size={18} /></span><span className="brand-text"><strong>eLABorate</strong><span>Laboratory Equipment Monitoring</span></span></Link>
          <nav aria-label="Main" className="nav">
            {NAV.map(([to, label, icon, end]) => <NavLink key={to} to={to} end={end}><Icon name={icon} size={17} /><span>{label}</span></NavLink>)}
            {isAdmin && <NavLink to="/admin"><Icon name="admin" size={17} /><span>Admin</span></NavLink>}
          </nav>
          <div className="account">
            <span className={'sys ' + (online === false ? 'off' : 'on')} role="status"><i aria-hidden="true" />{online === null ? 'Checking' : online ? 'Online' : 'Offline'}<span className="sr"> system status</span></span>
            <UserMenu user={user} theme={theme} onToggleTheme={toggleTheme} onLogout={logout} />
          </div>
        </header>
        <main id="main">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/map" element={<LabMap />} />
            <Route path="/equipment" element={<Equipment />} />
            <Route path="/equipment/:id" element={<EquipmentDetail />} />
            <Route path="/equipment/:id/inspect" element={<InspectRedirect />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/reports/new" element={<ReportRedirect />} />
            <Route path="/admin" element={isAdmin ? <Admin /> : <Navigate to="/" replace />} />
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </ReportProvider></RoomProvider></DataProvider></ToastProvider>
    </AuthCtx.Provider>
  );
}
