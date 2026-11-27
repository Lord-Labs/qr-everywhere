import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronLeft, Clipboard, KeyRound, LayoutGrid, Link2, Plus, RefreshCw, ScanLine, Search } from 'lucide-react';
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
    setError('');
    api(id ? '/' + id : '').then((result) => { if (active) setData(result); }).catch((issue) => { if (active) setError(arabicError(issue.message)); });
    return () => { active = false; };
  }, [id, revision, username]);
  const title = id ? data?.title || 'تفاصيل الرمز' : 'رموزي';
  function restoreWorkspace() {
    setData(null);
    refresh();
  }

  return <main className="workspace-page" id="main">
    {id && <a className="text-button back" href="#codes"><ArrowLeft className="directional" size={17} aria-hidden="true" /> كل الرموز</a>}
    <div className="workspace-heading">
      <div><h1 ref={heading} tabIndex={-1} dir="auto">{title}</h1><p>{id ? 'تابع المسحات أو غيّر الوجهة.' : 'الرموز اللي حفظتها من الاستوديو.'}</p></div>
      {!id && <a href="/studio/" className="button primary"><Plus size={18} aria-hidden="true" /> أنشئ رمزًا</a>}
    </div>
    {error && <div className="empty-state"><p role="alert">{error}</p>{id && <a href="#codes" className="button secondary">رموزي</a>}</div>}
    {!error && !data && <p role="status">جارٍ تحميل مساحة العمل…</p>}
    {!error && data?.id === id && id && <CodeDetails key={id} code={data} refresh={refresh} />}
    {!error && data?.codes && !id && <>
      <CodeLibrary codes={data.codes} />
      <div className="workspace-account">
        {username ? <div className="account-note">سجّلت الدخول باسم <strong dir="auto">{username}</strong>. {canLinkGoogle && <button type="button" className="text-button" onClick={() => onSignIn(true)}>اربط حساب Google</button>}</div>
          : <><div className="account-note">عايز تفتح رموزك على جهاز تاني؟ <button type="button" className="text-button" onClick={onSignIn}>سجّل الدخول</button></div><Workspace refresh={restoreWorkspace} /></>}
      </div>
    </>}
  </main>;
}

const number = new Intl.NumberFormat('ar-EG');

function CodeLibrary({ codes }) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [feedback, setFeedback] = useState(null);
  const searchInput = useRef(null);
  const search = query.trim().toLocaleLowerCase();
  const scans = codes.reduce((total, code) => total + code.scanCount, 0);
  const matching = codes.filter((code) =>
    (!kind || code.kind === kind) && code.title.toLocaleLowerCase().includes(search));

  async function copyLink(code) {
    try {
      await navigator.clipboard.writeText(scanUrl(code.id));
      setFeedback({ id: code.id, copied: true, message: 'تم نسخ رابط ' + code.title });
    } catch {
      setFeedback({ id: code.id, copied: false, message: 'تعذّر النسخ. تقدر تنسخ الرابط من صفحة إدارة الرمز.' });
    }
  }

  function resetFilters() {
    setQuery('');
    setKind('');
    searchInput.current?.focus();
  }

  return <>
    <dl className="workspace-metrics">
      <div><dt><LayoutGrid size={17} aria-hidden="true" /> الرموز المنشورة</dt><dd>{number.format(codes.length)}</dd></div>
      <div><dt><ScanLine size={17} aria-hidden="true" /> إجمالي المسحات</dt><dd>{number.format(scans)}</dd></div>
    </dl>
    <section className="code-library" aria-labelledby="library-heading">
      <div className="library-toolbar">
        <h2 id="library-heading">الرموز المحفوظة</h2>
        {codes.length > 0 && <div className="library-filters">
          <label className="library-search">
            <Search size={17} aria-hidden="true" />
            <span className="visually-hidden">ابحث باسم الرمز</span>
            <input ref={searchInput} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث باسم الرمز" />
          </label>
          <label className="visually-hidden" htmlFor="library-kind">نوع الوجهة</label>
          <select id="library-kind" value={kind} onChange={(event) => setKind(event.target.value)}>
            <option value="">كل الأنواع</option>
            {kinds.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>}
      </div>
      <p className="visually-hidden" role="status">{feedback?.message}</p>
      {codes.length === 0 ? <div className="empty-state"><LayoutGrid size={30} aria-hidden="true" /><h3>لا توجد رموز منشورة بعد</h3><p>احفظ رمزًا من الاستوديو وهتلاقيه هنا.</p><a href="/studio/" className="button secondary">افتح الاستوديو</a></div>
      : matching.length === 0 ? <div className="library-empty"><p role="status">مفيش رموز مطابقة للبحث.</p><button type="button" className="button secondary" onClick={resetFilters}>امسح البحث والفلترة</button></div>
      : <ul className="code-list">
        {matching.map((code) => {
          const type = kinds.find(({ id }) => id === code.kind);
          const Icon = type.icon;
          const result = feedback?.id === code.id ? feedback : null;
          return <li key={code.id} className="code-item">
            <div className="code-info">
              <span className="code-icon"><Icon size={20} aria-hidden="true" /></span>
              <div className="code-label">
                <strong><bdi>{code.title}</bdi></strong>
                <span className="code-meta"><span>{type.label}</span><span>{number.format(code.scanCount)} مسح</span></span>
              </div>
            </div>
            <div className="code-actions">
              <button type="button" className="button secondary" onClick={() => copyLink(code)}
                aria-label={(result?.copied ? 'تم نسخ رابط ' : 'نسخ رابط ') + code.title}>
                <Clipboard size={16} aria-hidden="true" /> {result?.copied ? 'تم النسخ' : 'نسخ الرابط'}
              </button>
              <a className="button code-edit" href={'#codes/' + code.id} aria-label={'إدارة رمز ' + code.title}>
                إدارة الرمز <ChevronLeft size={16} aria-hidden="true" />
              </a>
            </div>
            {result && !result.copied && <p className="code-copy-error error">{result.message}</p>}
          </li>;
        })}
      </ul>}
    </section>
  </>;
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
    const fileInput = event.currentTarget.elements.namedItem('file');
    try {
      const body = formBody(title, kind, values);
      const saved = await api('/' + code.id, 'PUT', body);
      setTitle(saved.title);
      if (kind === 'link') setValues({ url: body.get('url') });
      if (values.file && fileInput) {
        setValues({ filename: values.file.name });
        fileInput.value = '';
      }
      setMessage('تم حفظ الوجهة.');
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
      <a className="button secondary" href={url} target="_blank" rel="noreferrer"><ArrowUpRight className="directional" size={16} aria-hidden="true" /> افتح الرابط</a>
    </div>
    {message && <p className="success" role="status">{message}</p>}
    <div className="detail-grid">
      <section className="detail-card report-card" aria-labelledby="scan-heading">
        <div className="stat-header"><h2 id="scan-heading">نشاط المسح</h2><button type="button" className="icon-button" title="تحديث الإحصائيات" aria-label="تحديث الإحصائيات" onClick={refresh}><RefreshCw size={18} /></button></div>
        <div className="stat-total"><strong>{code.scanCount}</strong><span>إجمالي عمليات الفتح</span></div>
        <Chart days={code.days} />
        <small>آخر ٧ أيام بتوقيت UTC. يُحتسب كل فتح لرابط المسح.</small>
      </section>
      <form className="detail-card" method="post" onSubmit={save} aria-labelledby="edit-destination">
        <h2 id="edit-destination"><Link2 size={19} aria-hidden="true" /> تعديل الوجهة</h2>
        <fieldset className="detail-fields" disabled={busy}>
          <legend className="visually-hidden">بيانات الوجهة</legend>
          <label className="field" htmlFor="edit-title"><span>اسم الرمز</span><input id="edit-title" dir="auto" name="title" required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
          <label className="field" htmlFor="edit-kind"><span>نوع الوجهة</span><select id="edit-kind" name="kind" value={kind} onChange={(event) => { setKind(event.target.value); setValues(event.target.value === code.kind ? code.payload : {}); setError(''); }}>
            {kinds.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select></label>
          <DestinationFields kind={kind} values={values} update={(name, value) => { setValues({ ...values, [name]: value }); setError(''); }} prefix="edit-" invalid={!!error} errorId="edit-error" />
        </fieldset>
        {error && <p id="edit-error" tabIndex={-1} ref={errorNode} className="error" role="alert">{error}</p>}
        <div className="edit-buttons"><button className="button primary" type="submit" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'احفظ الوجهة'}</button><button className="text-button danger" type="button" disabled={busy} onClick={remove}>حذف الرمز</button></div>
      </form>
    </div>
  </>;
}
