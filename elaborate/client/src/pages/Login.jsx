import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { Icon } from '../icons.jsx';
import Logo from '../Logo.jsx';
import './Login.css';

// Full-page sign-in shown before anything else. Students can create their own account; staff accounts are created by an administrator.
export default function Login({ theme, onToggleTheme }) {
  const { login } = useAuth(), nav = useNavigate(), { pathname } = useLocation();
  const [reg, setReg] = useState(false), [f, setF] = useState({ fullName: '', email: '', password: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const submit = async e => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const res = await api(reg ? '/auth/register' : '/auth/login', { method: 'POST', body: f }); login(res); if (pathname === '/login') nav('/', { replace: true }); }   // any other page the visitor asked for simply opens
    catch (er) { setErr(er.message); setBusy(false); }
  };
  return (
    <div className="login-page">
      <button className="btn ghost icon-btn login-theme" onClick={onToggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
      <main id="main" className="login-card">
        <Logo size={56} />
        <h1>eLABorate</h1>
        <p className="muted">Laboratory Equipment Monitoring</p>
        <form onSubmit={submit} className="stack">
          <h2 className="login-title">{reg ? 'Create student account' : 'Log in to continue'}</h2>
          {reg && <label className="field"><span>Full name</span><input name="fullName" required autoComplete="name" value={f.fullName} onChange={set('fullName')} /></label>}
          <label className="field"><span>Email</span><input name="email" type="email" required autoComplete="email" spellCheck={false} autoCapitalize="none" value={f.email} onChange={set('email')} /></label>
          <label className="field"><span>Password</span><input name="password" type="password" required minLength="6" autoComplete={reg ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} /></label>
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Please wait…' : reg ? 'Sign up' : 'Log in'}</button>
        </form>
        <p className="muted small">{reg ? 'Already have an account?' : 'New student?'} <button type="button" className="link" onClick={() => { setReg(!reg); setErr(''); }}>{reg ? 'Log in' : 'Create an account'}</button></p>
      </main>
    </div>
  );
}
