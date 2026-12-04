import { useEffect, useState } from 'react';
import { api } from './api.js';

export default function LeadDetail({ id, onClose }) {
  const [lead, setLead] = useState(null);
  const [note, setNote] = useState('');
  const [fu, setFu] = useState({ text: '', dueDate: '' });
  const [error, setError] = useState('');

  useEffect(() => { api('/leads/' + id).then(setLead).catch(e => setError(e.message)); }, [id]);
  const run = async (path, opts) => { try { setLead(await api(`/leads/${id}${path}`, opts)); setError(''); } catch (e) { setError(e.message); } };

  if (!lead) return <div className="drawer"><p>{error || 'Loading…'}</p></div>;
  return (
    <div className="overlay" onClick={onClose}>
      <aside className="drawer" onClick={e => e.stopPropagation()}>
        <div className="row between"><h2>{lead.name}</h2><button onClick={onClose}>Close</button></div>
        <p className="muted">{lead.email}{lead.phone && ' · ' + lead.phone}</p>
        <p className="muted">Source: {lead.source}</p>
        {lead.message && <blockquote>{lead.message}</blockquote>}
        <label>Status
          <select value={lead.status} onChange={e => run('', { method: 'PATCH', body: { status: e.target.value } })}>
            {['new', 'contacted', 'converted'].map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
        {error && <p className="error">{error}</p>}

        <h3>Notes</h3>
        <form className="row" onSubmit={e => { e.preventDefault(); if (note) { run('/notes', { method: 'POST', body: { text: note } }); setNote(''); } }}>
          <input placeholder="Write a note" value={note} onChange={e => setNote(e.target.value)} />
          <button className="primary">Add note</button>
        </form>
        <ul>{[...lead.notes].reverse().map(n => (
          <li key={n._id}><span>{n.text}<small>{new Date(n.createdAt).toLocaleString()}</small></span>
            <button className="link danger" onClick={() => run('/notes/' + n._id, { method: 'DELETE' })}>Remove</button></li>))}
        </ul>

        <h3>Follow-ups</h3>
        <form className="row wrap" onSubmit={e => { e.preventDefault(); run('/followups', { method: 'POST', body: fu }); setFu({ text: '', dueDate: '' }); }}>
          <input placeholder="What to do" value={fu.text} onChange={e => setFu({ ...fu, text: e.target.value })} required />
          <input type="date" value={fu.dueDate} onChange={e => setFu({ ...fu, dueDate: e.target.value })} required />
          <button className="primary">Add follow-up</button>
        </form>
        <ul>{lead.followUps.map(f => {
          const late = !f.done && new Date(f.dueDate) < new Date();
          return (
            <li key={f._id} className={f.done ? 'done' : late ? 'late' : ''}>
              <label className="check"><input type="checkbox" checked={f.done} onChange={e => run('/followups/' + f._id, { method: 'PATCH', body: { done: e.target.checked } })} />
                <span>{f.text}<small>Due {new Date(f.dueDate).toLocaleDateString()}{late && ' (overdue)'}</small></span></label>
              <button className="link danger" onClick={() => run('/followups/' + f._id, { method: 'DELETE' })}>Remove</button>
            </li>);
        })}</ul>
      </aside>
    </div>
  );
}
