import React, { useCallback, useEffect, useState } from 'react';
import { api, STATUSES, PLATFORMS, CURRENCIES } from './api.js';

const empty = { title: '', client: '', platform: 'Upwork', status: 'new', budget: 0, currency: 'USD', connects: 0, link: '', notes: '', next_follow_up: '' };

function LeadForm({ lead, onSave, onCancel }) {
  const [f, setF] = useState({ ...empty, ...lead, next_follow_up: lead?.next_follow_up || '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await onSave({ ...f, budget: Number(f.budget) || 0, connects: Number(f.connects) || 0, next_follow_up: f.next_follow_up || null });
    } catch (err) { setError(err.message); }
  };

  return (
    <div className="overlay" onClick={onCancel}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{lead?.id ? 'Edit lead' : 'New lead'}</h2>
        <label>Title<input value={f.title} onChange={set('title')} autoFocus maxLength={200} /></label>
        <div className="row">
          <label>Client<input value={f.client} onChange={set('client')} /></label>
          <label>Platform<select value={f.platform} onChange={set('platform')}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></label>
        </div>
        <div className="row">
          <label>Status<select value={f.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label>Follow-up date<input type="date" value={f.next_follow_up} onChange={set('next_follow_up')} /></label>
        </div>
        <div className="row three">
          <label>Budget<input type="number" min="0" value={f.budget} onChange={set('budget')} /></label>
          <label>Currency<select value={f.currency} onChange={set('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Connects<input type="number" min="0" step="1" value={f.connects} onChange={set('connects')} /></label>
        </div>
        <label>Link<input value={f.link} onChange={set('link')} placeholder="https://" /></label>
        <label>Notes<textarea rows="3" value={f.notes} onChange={set('notes')} /></label>
        {error && <div className="error" role="alert">{error}</div>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
          <button className="btn">Save</button>
        </div>
      </form>
    </div>
  );
}

export default function Leads({ onChanged }) {
  const [leads, setLeads] = useState([]);
  const [filters, setFilters] = useState({ q: '', status: '', platform: '' });
  const [editing, setEditing] = useState(null); // null | {} (new) | lead
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.leads(filters).then(setLeads).catch((e) => setError(e.message));
  }, [filters]);
  useEffect(() => { load(); }, [load]);

  const save = async (data) => {
    if (editing?.id) await api.updateLead(editing.id, data);
    else await api.createLead(data);
    setEditing(null); load(); onChanged();
  };
  const remove = async (l) => {
    if (!confirm(`Delete "${l.title}"?`)) return;
    await api.deleteLead(l.id); load(); onChanged();
  };
  const quickStatus = async (l, status) => { await api.updateLead(l.id, { status }); load(); onChanged(); };
  const setF = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });
  const csvHref = `/api/leads.csv?${new URLSearchParams(Object.entries(filters).filter(([, v]) => v))}`;

  return (
    <>
      <header className="head">
        <h1>Leads</h1>
        <div className="head-actions">
          <a className="btn ghost" href={csvHref}>Export CSV</a>
          <button className="btn" onClick={() => setEditing({})}>New lead</button>
        </div>
      </header>

      <div className="filters">
        <input placeholder="Search title, client, notes…" value={filters.q} onChange={setF('q')} />
        <select value={filters.status} onChange={setF('status')}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={filters.platform} onChange={setF('platform')}><option value="">All platforms</option>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select>
      </div>

      {error && <div className="error">{error}</div>}
      <div className="table-wrap">
        <table className="leads">
          <thead><tr><th>Lead</th><th>Platform</th><th>Status</th><th>Budget</th><th>Follow-up</th><th /></tr></thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td><b>{l.title}</b><small>{l.client}</small></td>
                <td>{l.platform}</td>
                <td>
                  <select className={`chip st-${l.status}`} value={l.status} onChange={(e) => quickStatus(l, e.target.value)} aria-label="Status">
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
                <td>{l.budget ? `${l.budget.toLocaleString('en')} ${l.currency}` : '–'}</td>
                <td>{l.next_follow_up || '–'}</td>
                <td className="end">
                  <button className="link" onClick={() => setEditing(l)}>Edit</button>
                  <button className="link" onClick={() => remove(l)}>Delete</button>
                </td>
              </tr>
            ))}
            {leads.length === 0 && <tr><td colSpan="6" className="muted center">No leads yet. Add the first one.</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && <LeadForm lead={editing} onSave={save} onCancel={() => setEditing(null)} />}
    </>
  );
}
