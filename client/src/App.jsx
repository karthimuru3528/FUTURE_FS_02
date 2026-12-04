import { useState } from 'react';
import { api, getToken, setToken } from './api.js';
import Dashboard from './Dashboard.jsx';

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault(); setError('');
    try { const r = await api('/auth/login', { method: 'POST', body: { email, password } }); setToken(r.token); onLogin(); }
    catch (err) { setError(err.message); }
  };
  return (
    <div className="login">
      <form onSubmit={submit} className="panel">
        <h1>Lead Desk</h1>
        <p className="muted">Sign in to manage your leads.</p>
        <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
        {error && <p className="error">{error}</p>}
        <button className="primary">Sign in</button>
      </form>
    </div>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(!!getToken());
  if (!authed) return <Login onLogin={() => setAuthed(true)} />;
  return <Dashboard onLogout={() => { setToken(null); setAuthed(false); }} />;
}
