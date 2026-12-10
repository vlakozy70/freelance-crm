import React, { useEffect, useState } from 'react';
import { api, STATUSES } from './api.js';

const money = (obj = {}) => {
  const parts = Object.entries(obj).map(([cur, v]) => `${Math.round(v).toLocaleString('en')} ${cur}`);
  return parts.length ? parts.join(' · ') : '0';
};

export default function Dashboard({ refreshKey, goLeads }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.stats().then(setStats).catch((e) => setError(e.message));
  }, [refreshKey]);

  if (error) return <div className="error">{error}</div>;
  if (!stats) return <p className="muted">Loading…</p>;

  const maxStatus = Math.max(1, ...STATUSES.map((s) => stats.byStatus[s] || 0));
  const platforms = Object.entries(stats.byPlatform).sort((a, b) => b[1].total - a[1].total);

  return (
    <>
      <header className="head">
        <h1>Dashboard</h1>
        <button className="btn" onClick={goLeads}>Open leads</button>
      </header>

      <section className="cards">
        <div className="card"><span className="lbl">Total leads</span><b>{stats.total}</b></div>
        <div className="card"><span className="lbl">Win rate</span><b>{stats.winRate === null ? '–' : `${stats.winRate}%`}</b><small>won / (won + lost)</small></div>
        <div className="card"><span className="lbl">Connects spent</span><b>{stats.connectsSpent}</b></div>
        <div className="card"><span className="lbl">Won value</span><b className="small">{money(stats.wonValue)}</b></div>
      </section>

      <section className="grid2">
        <div className="panel">
          <h2>Pipeline</h2>
          {STATUSES.map((s) => (
            <div className="bar-row" key={s}>
              <span className="bar-name">{s}</span>
              <div className="bar"><i style={{ width: `${((stats.byStatus[s] || 0) / maxStatus) * 100}%` }} /></div>
              <span className="bar-n">{stats.byStatus[s] || 0}</span>
            </div>
          ))}
        </div>

        <div className="panel">
          <h2>By platform</h2>
          {platforms.length === 0 && <p className="muted">No data yet.</p>}
          {platforms.length > 0 && (
            <table className="mini">
              <thead><tr><th>Platform</th><th>Leads</th><th>Won</th><th>Connects</th></tr></thead>
              <tbody>
                {platforms.map(([name, p]) => (
                  <tr key={name}><td>{name}</td><td>{p.total}</td><td>{p.won}</td><td>{p.connects}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="panel">
        <h2>Follow-ups due</h2>
        {stats.followUpsDue.length === 0
          ? <p className="muted">Nothing overdue. Nice.</p>
          : (
            <ul className="due">
              {stats.followUpsDue.map((l) => (
                <li key={l.id}><b>{l.title}</b><span>{l.client || l.platform}</span><em>{l.next_follow_up}</em></li>
              ))}
            </ul>
          )}
      </section>
    </>
  );
}
