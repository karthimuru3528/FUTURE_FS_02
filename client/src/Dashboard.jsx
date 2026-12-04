import { useEffect, useState, useCallback } from 'react';
import { api } from './api.js';
import LeadDetail from './LeadDetail.jsx';

const STATUSES = ['new', 'contacted', 'converted'];

export default function Dashboard({ onLogout }) {
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({});
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', source: 'manual' });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const p = new URLSearchParams({ ...(status && { status }), ...(q && { q }) });
      const [l, s] = await Promise.all([api('/leads?' + p), api('/leads/stats')]);
      setLeads(l); setStats(s); setError('');
    } catch (e) { setError(e.message); }
  }, [status, q]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const changeStatus = async (id, s) => { await api('/leads/' + id, { method: 'PATCH', body: { status: s } }); load(); };
  const remove = async id => { if (confirm('Delete this lead permanently?')) { await api('/leads/' + id, { method: 'DELETE' }); load(); } };
  const add = async e => {
    e.preventDefault();
    try { await api('/leads', { method: 'POST', body: form }); setForm({ name: '', email: '', source: 'manual' }); setAdding(false); load(); }
    catch (err) { setError(err.message); }
  };

  return (
    <div className="shell">
      <header>
        <h1>Lead Desk</h1>
        <div className="row"><button onClick={() => setAdding(!adding)}>Add lead</button><button onClick={onLogout}>Sign out</button></div>
      </header>

      <section className="stats">
        {[['Total', stats.total], ['New', stats.new], ['Contacted', stats.contacted], ['Converted', stats.converted], ['Follow-ups due', stats.followUpsDue]]
          .map(([k, v]) => <div key={k} className="stat"><b>{v ?? 0}</b><span>{k}</span></div>)}
      </section>

      {adding && (
        <form className="panel row wrap" onSubmit={add}>
          <input placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
          <input type="email" placeholder="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
          <input placeholder="Source" value={form.source} onChange={e => setForm({ ...form, source: e.target.value })} />
          <button className="primary">Save lead</button>
        </form>
      )}

      <div className="row wrap filters">
        <input placeholder="Search name, email or source" value={q} onChange={e => setQ(e.target.value)} />
        <select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {STATUSES.map(s => <option key={s}>{s}</option>)}
        </select>
      </div>
      {error && <p className="error">{error}</p>}

      <div className="tablewrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Source</th><th>Status</th><th>Received</th><th></th></tr></thead>
          <tbody>
            {leads.map(l => (
              <tr key={l._id}>
                <td><a href="#" onClick={e => { e.preventDefault(); setOpenId(l._id); }}>{l.name}</a></td>
                <td>{l.email}</td>
                <td>{l.source}</td>
                <td>
                  <select className={'badge ' + l.status} value={l.status} onChange={e => changeStatus(l._id, e.target.value)}>
                    {STATUSES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </td>
                <td>{new Date(l.createdAt).toLocaleDateString()}</td>
                <td><button className="link danger" onClick={() => remove(l._id)}>Delete</button></td>
              </tr>
            ))}
            {!leads.length && <tr><td colSpan="6" className="muted empty">No leads yet. Point your website contact form at POST /api/leads/public, or add one above.</td></tr>}
          </tbody>
        </table>
      </div>

      {openId && <LeadDetail id={openId} onClose={() => { setOpenId(null); load(); }} />}
    </div>
  );
}
