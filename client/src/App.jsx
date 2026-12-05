import { useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes, Link, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import { api } from './api';
import { AuthCtx } from './auth.jsx';
import { DataProvider, ToastProvider } from './ui.jsx';
import { RoomProvider } from './room.jsx';
import { ReportProvider } from './report.jsx';
import { Icon } from './icons.jsx';
import Logo from './Logo.jsx';
import Home from './pages/Home.jsx';
import Equipment from './pages/Equipment.jsx';
import EquipmentDetail from './pages/EquipmentDetail.jsx';
import Reports from './pages/Reports.jsx';
import LabMap from './pages/LabMap.jsx';
import Admin from './pages/Admin.jsx';
import Login from './pages/Login.jsx';

export { useAuth } from './auth.jsx';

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

const NAV = [['/', 'Dashboard', 'home', true], ['/map', 'Lab Map', 'map'], ['/equipment', 'Equipment', 'monitor'], ['/reports', 'Reports', 'clipboard']];

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [online, setOnline] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  // The browser chrome colour follows the theme, so the window frame matches the page. The .theme-switch class lets every
  // colour ease over ~250 ms instead of snapping; it is removed again so it never interferes with normal interactions.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('theme-switch');
    root.dataset.theme = theme; localStorage.setItem('theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0d131a' : '#eef1f5');
    const t = setTimeout(() => root.classList.remove('theme-switch'), 320);
    return () => clearTimeout(t);
  }, [theme]);
  const login = ({ token, user }) => { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); setUser(user); };
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); };
  useEffect(() => { window.addEventListener('auth:expired', logout); return () => window.removeEventListener('auth:expired', logout); }, []);
  useEffect(() => { const ping = () => api('/health').then(() => setOnline(true)).catch(() => setOnline(false)); ping(); const t = setInterval(ping, 30000); return () => clearInterval(t); }, []);
  const isAdmin = user?.role === 'admin', next = theme === 'dark' ? 'light' : 'dark', toggleTheme = () => setTheme(next);
  // Every new page starts at the top (back/forward keep the browser's own position) and takes focus, so the new heading is announced
  const loc = useLocation(), navType = useNavigationType(), firstNav = useRef(true);
  useEffect(() => {
    if (firstNav.current) { firstNav.current = false; return; }
    if (navType !== 'POP') window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [loc.pathname, user]);
  // Nothing is shown (and no data is requested) until the visitor has logged in
  if (!user) return <AuthCtx.Provider value={{ user, login, logout }}><Login theme={theme} onToggleTheme={toggleTheme} /></AuthCtx.Provider>;
  return (
    <AuthCtx.Provider value={{ user, login, logout }}>
      <ToastProvider><DataProvider><RoomProvider><ReportProvider>
        <a className="skip" href="#main">Skip to content</a>
        <header className="topbar">
          <Link to="/" className="brand" aria-label="eLABorate, laboratory equipment monitoring"><Logo /><strong className="brand-name">eLABorate</strong></Link>
          <nav aria-label="Main" className="nav">
            {NAV.map(([to, label, icon, end]) => <NavLink key={to} to={to} end={end}><Icon name={icon} size={17} /><span>{label}</span></NavLink>)}
            {isAdmin && <NavLink to="/admin"><Icon name="admin" size={17} /><span>Admin</span></NavLink>}
          </nav>
          <div className="account">
            <span className={'sys ' + (online === false ? 'off' : 'on')} role="status"><i aria-hidden="true" />{online === null ? 'Checking' : online ? 'Online' : 'Offline'}<span className="sr"> system status</span></span>
            <UserMenu user={user} theme={theme} onToggleTheme={toggleTheme} onLogout={logout} />
          </div>
        </header>
        <main id="main" key={loc.pathname} tabIndex={-1} className="page-enter">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/map" element={<LabMap />} />
            <Route path="/equipment" element={<Equipment />} />
            <Route path="/equipment/:id" element={<EquipmentDetail />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/admin" element={isAdmin ? <Admin /> : <Navigate to="/" replace />} />
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </ReportProvider></RoomProvider></DataProvider></ToastProvider>
    </AuthCtx.Provider>
  );
}
