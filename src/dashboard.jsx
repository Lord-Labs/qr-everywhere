import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Clipboard, KeyRound, LayoutGrid, Link2, Plus, RefreshCw } from 'lucide-react';
import { api, getWorkspace, scanUrl, setWorkspace } from './api.js';
import { arabicError } from './arabic-error.js';
import { DestinationFields, formBody, kinds } from './editor.jsx';

function Workspace({ refresh }) {
  const [notice, setNotice] = useState('');
  const current = getWorkspace();
  async function copy() {
    try { await navigator.clipboard.writeText(current); setNotice('تم نسخ مفتاح مساحة العمل. احتفظ به في مكان خاص.'); }
    catch { setNotice('حدّد مفتاح مساحة العمل وانسخه يدويًا.'); }
  }
  function restore(event) {
    event.preventDefault();
    const key = new FormData(event.currentTarget).get('key').trim().toLowerCase();
    if (current && key !== current && !window.confirm('تبدّل مساحة العمل؟ احتفظ بالمفتاح الحالي لتقدر ترجع لها.')) return;
    try { setWorkspace(key); setNotice('تم فتح مساحة العمل.'); refresh(); }
    catch (error) { setNotice(error.message); }
  }
  return <details className="workspace">
    <summary><KeyRound size={17} /> الوصول إلى مساحة العمل</summary>
    <div className="workspace-body">
      <p>احتفظ بمفتاحك لفتح رموزك في متصفح آخر. أي شخص معه المفتاح يستطيع إدارة الرموز.</p>
      {current && <div className="copy-key"><label className="field" htmlFor="current-key"><span>مفتاح مساحة العمل الحالي</span><input id="current-key" dir="ltr" value={current} readOnly onFocus={(event) => event.currentTarget.select()} /></label><button type="button" onClick={copy} className="button secondary"><Clipboard size={16} /> نسخ المفتاح</button></div>}
      <form className="copy-key" method="post" onSubmit={restore}>
        <label className="field" htmlFor="restore-key"><span>استعادة مساحة عمل بالمفتاح</span><input id="restore-key" dir="ltr" name="key" type="text" required maxLength={64} autoComplete="off" spellCheck={false} /></label>
        <button className="button secondary" type="submit">فتح مساحة العمل</button>
      </form>
      {notice && <p role="status">{notice}</p>}
    </div>
  </details>;
}

function Chart({ days }) {
  const max = Math.max(1, ...days.map(({ count }) => count));
  const formatter = new Intl.DateTimeFormat('ar', { weekday: 'short', timeZone: 'UTC' });
  return <ul className="chart" aria-label="عدد المسحات يوميًا خلال آخر ٧ أيام">{days.map(({ day, count }) =>
    <li key={day} title={day + ' · ' + count + ' عملية فتح'}><span className="bar-label">{count}</span><span className="bar-track"><span style={{ '--height': Math.round(100 * count / max) + '%' }} /></span><span>{formatter.format(new Date(day + 'T00:00:00Z'))}</span></li>)}</ul>;
}

export function Dashboard({ id, username, onSignIn, canLinkGoogle }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [id]);
  useEffect(() => {
    let active = true;
    setError(''); setData(null);
    api(id ? '/' + id : '').then((result) => { if (active) setData(result); }).catch((issue) => { if (active) setError(arabicError(issue.message)); });
    return () => { active = false; };
  }, [id, revision, username]);
  const title = id ? data?.title || 'تفاصيل الرمز' : 'رموزي';
  return <main className="workspace-page wrap" id="main">
    {id && <a className="text-button back" href="#codes"><ArrowLeft className="directional" size={17} /> رموزي</a>}
    <div className="workspace-heading"><div><h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p>{id ? 'عدّل الوجهة وتابع عدد المسحات.' : 'أدر رموز QR التي نشرتها.'}</p></div>
      <a href="/studio/" className="button primary"><Plus size={18} /> أنشئ رمزًا</a></div>
    {error && <div className="empty-state"><p role="alert">{error}</p><a href="#codes" className="button secondary">رموزي</a></div>}
    {!error && !data && <p role="status">جارٍ تحميل مساحة العمل…</p>}
    {data?.id === id && id && <CodeDetails key={id} code={data} refresh={refresh} />}
    {data?.codes && !id && <>
      {data.codes.length === 0 ? <div className="empty-state"><LayoutGrid size={29} /><h2>لا توجد رموز منشورة بعد</h2><p>رموزك المنشورة من الاستوديو تظهر هنا.</p><a href="/studio/" className="button secondary">افتح الاستوديو</a></div>
      : <ul className="code-list">{data.codes.map((code) => {
        const type = kinds.find(({ id: kind }) => kind === code.kind);
        const Icon = type.icon;
        return <li key={code.id}><a href={'#codes/' + code.id}><span className="code-icon"><Icon size={21} /></span>
          <span className="code-list-title"><strong>{code.title}</strong><small>{type.label}</small></span>
          <span className="code-count">{code.scanCount} مسح</span><ArrowUpRight size={17} aria-hidden="true" /></a></li>;
      })}</ul>}
      {username ? <div className="account-note">سجّلت الدخول باسم <strong dir="auto">{username}</strong>. {canLinkGoogle && <button type="button" className="text-button" onClick={() => onSignIn(true)}>اربط حساب Google</button>}</div>
        : <><div className="account-note">تريد فتح رموزك على جهاز آخر؟ <button type="button" className="text-button" onClick={onSignIn}>سجّل الدخول أو أنشئ حسابًا</button></div><Workspace refresh={refresh} /></>}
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
    } catch (issue) { setError(arabicError(issue.message)); requestAnimationFrame(() => errorNode.current?.focus()); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!window.confirm('تحذف الرمز؟ رابط النسخ المطبوعة سيتوقف عن العمل.')) return;
    setBusy(true);
    try { await api('/' + code.id, 'DELETE'); location.hash = 'codes'; }
    catch (issue) { setError(arabicError(issue.message)); setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setMessage('تم نسخ رابط المسح.'); }
    catch { setMessage('حدّد رابط المسح وانسخه يدويًا.'); }
  }
  return <>
    <div className="share-row">
      <div className="field"><label htmlFor="scan-link">رابط المسح الثابت</label><input id="scan-link" dir="ltr" value={url} readOnly onFocus={(event) => event.currentTarget.select()} /></div>
      <button type="button" className="button secondary" onClick={copy}><Clipboard size={16} /> نسخ </button>
      <a className="button secondary" href={url} target="_blank" rel="noreferrer"><Link2 size={16} /> افتح الرابط</a>
    </div>
    {message && <p className="success" role="status">{message}</p>}
    <div className="detail-grid">
      <form className="detail-card" method="post" onSubmit={save} aria-labelledby="edit-destination">
        <h2 id="edit-destination">تعديل الوجهة</h2>
        <label className="field" htmlFor="edit-name"><span>اسم الرمز</span><input id="edit-name" dir="auto" name="title" required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="field" htmlFor="edit-kind"><span>نوع الوجهة</span><select id="edit-kind" name="kind" value={kind} onChange={(event) => { setKind(event.target.value); setValues(event.target.value === code.kind ? code.payload : {}); setError(''); }}>
          {kinds.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <DestinationFields kind={kind} values={values} update={(name, value) => { setValues({ ...values, [name]: value }); setError(''); }} prefix="edit-" invalid={!!error} errorId="edit-error" />
        {error && <p id="edit-error" tabIndex={-1} ref={errorNode} className="error" role="alert">{error}</p>}
        <div className="edit-buttons"><button className="button primary" type="submit" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'احفظ الوجهة'}</button><button className="text-button danger" type="button" disabled={busy} onClick={remove}>حذف الرمز</button></div>
      </form>
      <section className="detail-card" aria-labelledby="scan-heading">
        <div className="stat-header"><h2 id="scan-heading">إحصائيات المسح</h2><button type="button" className="icon-button" title="تحديث الإحصائيات" aria-label="تحديث الإحصائيات" onClick={refresh}><RefreshCw size={18} /></button></div>
        <div className="stat-total"><strong>{code.scanCount}</strong> إجمالي عمليات الفتح</div><Chart days={code.days} /><small>آخر ٧ أيام بتوقيت UTC. يُحتسب كل فتح لرابط المسح.</small>
      </section>
    </div>
  </>;
}
