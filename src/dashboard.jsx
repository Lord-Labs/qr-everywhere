import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Clipboard, KeyRound, LayoutGrid, Link2, Plus, RefreshCw } from 'lucide-react';
import { api, getWorkspace, scanUrl, setWorkspace } from './api.js';
import { DestinationFields, formBody, kinds } from './editor.jsx';

function Workspace({ refresh }) {
  const [notice, setNotice] = useState('');
  const current = getWorkspace();
  async function copy() {
    try { await navigator.clipboard.writeText(current); setNotice('Workspace key copied. Keep it somewhere private.'); }
    catch { setNotice('Select the workspace key and copy it manually.'); }
  }
  function restore(event) {
    event.preventDefault();
    const key = new FormData(event.currentTarget).get('key').trim().toLowerCase();
    if (current && key !== current && !window.confirm('Switch workspaces? Back up your current key first so you can return.')) return;
    try { setWorkspace(key); setNotice('Workspace opened.'); refresh(); }
    catch (error) { setNotice(error.message); }
  }
  return <details className="workspace">
    <summary><KeyRound size={17} /> Workspace access</summary>
    <div className="workspace-body">
      <p>Back up your key to reopen your codes on another browser. Anyone with the key can manage your codes.</p>
      {current && <div className="copy-key"><label className="field" htmlFor="current-key"><span>Current workspace key</span><input id="current-key" value={current} readOnly onFocus={(event) => event.currentTarget.select()} /></label><button type="button" onClick={copy} className="button secondary"><Clipboard size={16} /> Copy key</button></div>}
      <form className="copy-key" method="post" onSubmit={restore}>
        <label className="field" htmlFor="restore-key"><span>Restore a workspace key</span><input id="restore-key" name="key" type="text" required maxLength={64} autoComplete="off" spellCheck={false} /></label>
        <button className="button secondary" type="submit">Open workspace</button>
      </form>
      {notice && <p role="status">{notice}</p>}
    </div>
  </details>;
}

function Chart({ days }) {
  const max = Math.max(1, ...days.map(({ count }) => count));
  const formatter = new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' });
  return <ul className="chart" aria-label="Daily scans in the last seven days">{days.map(({ day, count }) =>
    <li key={day} title={day + ' · ' + count + ' opens'}><span className="bar-label">{count}</span><span className="bar-track"><span style={{ '--height': Math.round(100 * count / max) + '%' }} /></span><span>{formatter.format(new Date(day + 'T00:00:00Z'))}</span></li>)}</ul>;
}

export function Dashboard({ id }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [id]);
  useEffect(() => {
    let active = true;
    setError(''); setData(null);
    api(id ? '/' + id : '').then((result) => { if (active) setData(result); }).catch((issue) => { if (active) setError(issue.message); });
    return () => { active = false; };
  }, [id, revision]);
  const title = id ? data?.title || 'Code details' : 'My codes';
  return <main className="workspace-page wrap" id="main">
    {id && <a className="text-button back" href="#codes"><ArrowLeft size={17} /> My codes</a>}
    <div className="workspace-heading"><div><span className="kicker">YOUR WORKSPACE</span><h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p>{id ? 'Update where it goes and see how often it’s opened.' : 'Manage the QR codes you’ve published.'}</p></div>
      <a href="#studio" className="button primary"><Plus size={18} /> Create a QR code</a></div>
    {error && <div className="empty-state"><p role="alert">{error}</p><a href="#codes" className="button secondary">My codes</a></div>}
    {!error && !data && <p role="status">Loading workspace…</p>}
    {data && id && <CodeDetails key={id} code={data} refresh={refresh} />}
    {data?.codes && !id && <>
      {data.codes.length === 0 ? <div className="empty-state"><LayoutGrid size={29} /><h2>No published codes yet.</h2><p>Publish a code in the studio and it will appear here.</p><a href="#studio" className="button secondary">Open the studio</a></div>
      : <ul className="code-list">{data.codes.map((code) => {
        const type = kinds.find(({ id: kind }) => kind === code.kind);
        const Icon = type.icon;
        return <li key={code.id}><a href={'#codes/' + code.id}><span className="code-icon"><Icon size={21} /></span>
          <span className="code-list-title"><strong>{code.title}</strong><small>{type.label}</small></span>
          <span className="code-count">{code.scanCount} {code.scanCount === 1 ? 'open' : 'opens'}</span><ArrowUpRight size={17} aria-hidden="true" /></a></li>;
      })}</ul>}
      <Workspace refresh={refresh} />
    </>}
  </main>;
}

function CodeDetails({ code, refresh }) {
  const [kind, setKind] = useState(code.kind);
  const [values, setValues] = useState(code.payload);
  const [title, setTitle] = useState(code.title);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const errorNode = useRef(null);
  const url = scanUrl(code.id);

  async function save(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      await api('/' + code.id, 'PUT', formBody(title, kind, values));
      refresh();
    } catch (issue) { setError(issue.message); requestAnimationFrame(() => errorNode.current?.focus()); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!window.confirm('Delete this QR code? Its printed link will stop working.')) return;
    setBusy(true);
    try { await api('/' + code.id, 'DELETE'); location.hash = 'codes'; }
    catch (issue) { setError(issue.message); setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setMessage('Scan link copied.'); }
    catch { setMessage('Select the scan link and copy it manually.'); }
  }
  return <>
    <div className="share-row">
      <div className="field"><label htmlFor="scan-link">Permanent scan link</label><input id="scan-link" value={url} readOnly onFocus={(event) => event.currentTarget.select()} /></div>
      <button type="button" className="button secondary" onClick={copy}><Clipboard size={16} /> Copy</button>
      <a className="button secondary" href={url} target="_blank" rel="noreferrer"><Link2 size={16} /> Open link</a>
    </div>
    {message && <p className="success" role="status">{message}</p>}
    <div className="detail-grid">
      <form className="detail-card" method="post" onSubmit={save} aria-labelledby="edit-destination">
        <h2 id="edit-destination">Edit destination</h2>
        <label className="field" htmlFor="edit-name"><span>Code name</span><input id="edit-name" name="title" required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="field" htmlFor="edit-kind"><span>Destination type</span><select id="edit-kind" name="kind" value={kind} onChange={(event) => { setKind(event.target.value); setValues(event.target.value === code.kind ? code.payload : {}); setError(''); }}>
          {kinds.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <DestinationFields kind={kind} values={values} update={(name, value) => { setValues({ ...values, [name]: value }); setError(''); }} prefix="edit-" invalid={!!error} errorId="edit-error" />
        {error && <p id="edit-error" tabIndex={-1} ref={errorNode} className="error" role="alert">{error}</p>}
        <div className="edit-buttons"><button className="button primary" type="submit" disabled={busy}>{busy ? 'Working…' : 'Save destination'}</button><button className="text-button danger" type="button" disabled={busy} onClick={remove}>Delete code</button></div>
      </form>
      <section className="detail-card" aria-labelledby="scan-heading">
        <div className="stat-header"><h2 id="scan-heading">Scan activity</h2><button type="button" className="icon-button" title="Refresh scans" aria-label="Refresh scans" onClick={refresh}><RefreshCw size={18} /></button></div>
        <div className="stat-total"><strong>{code.scanCount}</strong> total opens</div><Chart days={code.days} /><small>Last 7 days · UTC · Counts opens of the scan link</small>
      </section>
    </div>
  </>;
}
