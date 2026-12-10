import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import Login from './Login.jsx';
import Dashboard from './Dashboard.jsx';
import Leads from './Leads.jsx';

export default function App() {
  const [auth, setAuth] = useState('loading'); // loading | in | out
  const [tab, setTab] = useState('dashboard');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    api.me().then(() => setAuth('in')).catch(() => setAuth('out'));
  }, []);

  if (auth === 'loading') return null;
  if (auth === 'out') return <Login onDone={() => setAuth('in')} />;

  const logout = async () => { await api.logout(); setAuth('out'); };
  const changed = () => setRefreshKey((k) => k + 1);

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">Vlad<span>.</span>CRM</div>
        {import.meta.env.VITE_DEMO && <div className="demo-note">Live demo · demo data, saved only in your browser</div>}
        <nav>
          <button className={tab === 'dashboard' ? 'nav on' : 'nav'} onClick={() => setTab('dashboard')}>Dashboard</button>
          <button className={tab === 'leads' ? 'nav on' : 'nav'} onClick={() => setTab('leads')}>Leads</button>
        </nav>
        <button className="nav out" onClick={logout}>Log out</button>
      </aside>
      <main className="main">
        {tab === 'dashboard'
          ? <Dashboard refreshKey={refreshKey} goLeads={() => setTab('leads')} />
          : <Leads onChanged={changed} />}
      </main>
    </div>
  );
}
