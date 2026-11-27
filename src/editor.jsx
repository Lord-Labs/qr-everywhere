import React, { useEffect, useRef, useState } from 'react';
import { Check, CircleDot, Download, FileText, ImagePlus, Link2, ScanLine, Square, UserRound, X } from 'lucide-react';
import { api, scanUrl } from './api.js';
import { arabicError } from './arabic-error.js';
import { destination, maxFileBytes } from '../worker/model.mjs';
import { exportPng, initialStyle, makeExampleArt, paintQr, readArtwork, swatches, verifyQr } from './qr.js';

export const kinds = [
  { id: 'link', label: 'رابط', icon: Link2 },
  { id: 'file', label: 'ملف', icon: FileText },
  { id: 'contact', label: 'جهة اتصال', icon: UserRound },
];

function OptionRow({ legend, name, selected, onChange, options, className = '' }) {
  return <fieldset className={'option-row ' + className}>
    <legend className="visually-hidden">{legend}</legend>
    <div className="options">{options.map(({ id, label, icon: Icon }) =>
      <label className="option" key={id}>
        <input className="visually-hidden" type="radio" name={name} value={id} checked={selected === id} onChange={() => onChange(id)} />
        <span>{Icon && <Icon size={16} aria-hidden="true" />}{label}</span>
      </label>)}
    </div>
  </fieldset>;
}

export function DestinationFields({ kind, values, update, prefix, errorId, invalid = false }) {
  const field = (name, label, props = {}) => <label className="field" key={name} htmlFor={prefix + name}>
    <span>{label}</span>
    <input id={prefix + name} name={name} value={values[name] ?? ''} onChange={(event) => update(name, event.target.value)}
      aria-describedby={invalid ? errorId : undefined} aria-invalid={invalid && (kind === 'link' || name === 'name') ? true : undefined} {...props} />
  </label>;
  if (kind === 'link') return field('url', 'رابط الوجهة', {
    placeholder: 'https://example.com', required: true, type: 'text', dir: 'ltr', inputMode: 'url', autoComplete: 'url',
    autoCorrect: 'off', autoCapitalize: 'none', spellCheck: false, maxLength: 2000,
  });
  if (kind === 'file') return <div className="field">
    <label htmlFor={prefix + 'file'}>الملف المراد مشاركته</label>
    <input id={prefix + 'file'} name="file" type="file" required={!values.filename}
      accept="application/pdf,image/png,image/jpeg,image/webp" aria-describedby={prefix + 'file-help' + (invalid ? ' ' + errorId : '')}
      aria-invalid={invalid || undefined} onChange={(event) => update('file', event.target.files[0] ?? null)} />
    <small id={prefix + 'file-help'}>{values.filename ? 'الملف الحالي: ' + values.filename + ' — اختر ملفًا آخر لاستبداله.' : 'PDF أو PNG أو JPG أو WebP، حتى ٨ ميغابايت.'}</small>
  </div>;
  return <div className="contact-fields">
    {field('name', 'الاسم الكامل', { required: true, autoComplete: 'name', maxLength: 120, placeholder: 'أحمد علي' })}
    {field('organization', 'الجهة (اختياري)', { autoComplete: 'organization', maxLength: 120, placeholder: 'اسم الشركة أو الاستوديو' })}
    {field('email', 'البريد الإلكتروني', { dir: 'ltr', type: 'email', autoComplete: 'email', maxLength: 200, placeholder: 'jamie@example.com' })}
    {field('phone', 'رقم الهاتف', { dir: 'ltr', type: 'tel', autoComplete: 'tel', maxLength: 50, placeholder: '+20 100 000 0000' })}
    <small>أضف رقم هاتف أو بريدًا إلكترونيًا.</small>
  </div>;
}

export function formBody(title, kind, values) {
  const body = new FormData();
  body.set('title', title.trim());
  body.set('kind', kind);
  if (kind === 'link') body.set('url', destination(kind, values).url);
  if (kind === 'contact') Object.entries(destination(kind, values)).forEach(([key, value]) => body.set(key, value));
  if (kind === 'file') {
    if (!values.file && !values.filename) throw new Error('اختر ملفًا للمشاركة.');
    if (values.file?.size > maxFileBytes) throw new Error('اختر ملفًا حجمه ٨ ميغابايت أو أقل.');
    if (values.file) body.set('file', values.file);
  }
  return body;
}

const modes = [
  { id: 'Classic', label: 'كلاسيكي' },
  { id: 'Logo', label: 'شعار' },
  { id: 'Image blend', label: 'دمج صورة' },
];
const shapes = [
  { id: 'Square', label: 'مربعات' },
  { id: 'Rounded', label: 'زوايا مستديرة' },
  { id: 'Dots', label: 'نقاط' },
];
const colorNames = ['أسود حبري', 'بنفسجي', 'أخضر صنوبر', 'طيني', 'كحلي'];

export function Editor() {
  const [kind, setKind] = useState('link');
  const [style, setStyle] = useState(initialStyle);
  const [values, setValues] = useState({});
  const [title, setTitle] = useState('');
  const [image, setImage] = useState(null);
  const [imageName, setImageName] = useState('');
  const [published, setPublished] = useState(null);
  const [check, setCheck] = useState(null);
  const [error, setError] = useState('');
  const [artError, setArtError] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [designOpen, setDesignOpen] = useState(() => matchMedia('(min-width: 46rem)').matches);
  const canvas = useRef(null);
  const upload = useRef(null);
  const form = useRef(null);
  const problem = useRef(null);

  useEffect(() => {
    const layout = matchMedia('(min-width: 46rem)');
    const onLayout = (event) => setDesignOpen(event.matches);
    layout.addEventListener('change', onLayout);
    return () => layout.removeEventListener('change', onLayout);
  }, []);

  let previewTarget = published ? scanUrl(published.id) : location.origin + '/';
  let staticTarget = '';
  if (kind === 'link') {
    try { staticTarget = destination('link', values).url; } catch { /* The editor can still show a sample. */ }
    if (!published && staticTarget) previewTarget = staticTarget;
  }
  function styleValue(name, value) {
    setStyle((previous) => ({ ...previous, [name]: value }));
    setNote('');
  }
  function value(name, value) {
    setValues((previous) => ({ ...previous, [name]: value }));
    setError('');
  }
  useEffect(() => {
    try {
      paintQr(canvas.current, previewTarget, style, image, 0.78);
      setCheck(null);
    } catch {
      setCheck({ ok: false, message: 'الرابط طويل جدًا للتصميم الحالي.' });
    }
  }, [previewTarget, style, image]);

  async function selectArt(file) {
    if (!file) return;
    try {
      const loaded = await readArtwork(file);
      setImage(loaded);
      setImageName(file.name);
      setArtError('');
    } catch (issue) { setArtError(issue.message); }
  }

  function verify() {
    try {
      const attempts = style.mode === 'Image blend' && image ? [0.78, 0.87, 0.94, 1] : [1];
      for (const strength of attempts) {
        paintQr(canvas.current, previewTarget, style, image, strength);
        if (verifyQr(canvas.current, previewTarget)) {
          setCheck({ ok: true, message: strength > 0.78 && attempts.length > 1 ? 'تم التحقق من القراءة بعد زيادة التباين.' : 'الرمز قابل للقراءة.' });
          return true;
        }
      }
      setCheck({ ok: false, message: 'تعذّرت قراءة الرمز. جرّب لونًا أغمق أو تصميمًا أبسط.' });
    } catch {
      setCheck({ ok: false, message: 'تعذّرت قراءة المعاينة. راجع الوجهة ونمط التصميم.' });
    }
    return false;
  }

  async function download() {
    if (!published && (kind !== 'link' || !staticTarget)) {
      setNote(kind === 'link' ? 'أدخل رابطًا صالحًا قبل التنزيل.' : 'انشر الرمز أولًا لتتمكّن من تنزيله.');
      if (kind === 'link') form.current.elements.url.focus();
      return;
    }
    setNote('');
    if (!verify()) return;
    try {
      await exportPng(canvas.current, title || published?.title || 'qr-everywhere');
      setNote('PNG downloaded.');
    } catch (issue) { setNote(issue.message); }
  }

  async function publish(event) {
    event.preventDefault();
    if (busy || published) return;
    setBusy(true);
    setError('');
    try {
      const fallback = ({ link: 'رابط موقع', contact: values.name, file: values.file?.name })[kind] || 'رمز QR';
      const result = await api('', 'POST', formBody(title.trim() || fallback.slice(0, 80), kind, values));
      setPublished(result);
      setCheck(null);
      setNote('الرمز القابل للتعديل جاهز. نزّل هذه النسخة للطباعة.');
    } catch (issue) {
      setError(arabicError(issue.message));
      requestAnimationFrame(() => problem.current?.focus());
    } finally { setBusy(false); }
  }

  return <section className="studio wrap" id="studio" aria-labelledby="studio-title">
    <div className="section-lead studio-lead"><h1 id="studio-title" className="studio-title">استوديو QR</h1>
      <p>اختر الوجهة وصمّم الرمز. نزّله مباشرة أو انشره لتعديل وجهته لاحقًا.</p></div>
    <div className="studio-card">
      <div className="preview-panel">
        <div className="preview-top"><span><span className="preview-indicator" /> معاينة مباشرة</span><span>{published ? 'رمز قابل للتعديل' : staticTarget ? 'رابط مباشر' : 'رمز تجريبي'}</span></div>
        <div className="preview-stage"><div className="preview-paper"><canvas ref={canvas} aria-label="معاينة رمز QR" role="img" /></div></div>
        <div className="preview-target"><Link2 aria-hidden="true" size={15} /> <span dir="auto" title={previewTarget}>{published || staticTarget ? previewTarget.replace(/^https?:\/\//, '') : 'هنا تظهر وجهة الرمز'}</span></div>
      </div>
      <form className="settings" ref={form} onSubmit={publish} action="/api/codes" method="post" aria-label="محرر رمز QR">
        <div className="panel-block">
          <h3>الوجهة</h3>
          <div className="field-label">ماذا يفتح الرمز؟</div>
          <OptionRow legend="نوع الوجهة" name="new-kind" options={kinds} selected={kind} onChange={(next) => { setKind(next); setPublished(null); setNote(''); setError(''); }} />
          <DestinationFields kind={kind} values={values} update={value} prefix="studio-" invalid={!!error} errorId="studio-error" />
          <label className="field" htmlFor="studio-title-input"><span>اسم الرمز <small>(اختياري)</small></span>
            <input id="studio-title-input" name="title" type="text" maxLength={80} dir="auto" placeholder="مثال: قائمة الصيف" value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
        </div>
        <details className="style-block" open={designOpen} onToggle={(event) => setDesignOpen(event.currentTarget.open)}>
          <summary>خصّص التصميم</summary>
          <div className="panel-block style-fields">
          <OptionRow legend="نمط التصميم" name="style-mode" options={modes} selected={style.mode} onChange={(next) => styleValue('mode', next)} />
          <div className="design-row">
            <fieldset className="color-set">
              <legend>لون الرمز</legend>
              <div className="swatches">
                {swatches.map((color, index) => <button type="button" key={color} title={colorNames[index]} aria-label={colorNames[index]}
                  aria-pressed={style.ink === color} className="swatch" style={{ '--ink': color }} onClick={() => styleValue('ink', color)}>{style.ink === color && <Check size={15} />}</button>)}
                <label className="custom-ink" title="لون مخصص"><span className="visually-hidden">لون مخصص</span><input type="color" name="ink" value={style.ink} onChange={(event) => styleValue('ink', event.target.value)} /></label>
              </div>
            </fieldset>
            <fieldset className="shape-set">
              <legend>شكل الوحدات</legend>
              <div className="shape-options">
                {shapes.map(({ id, label }) => <button type="button" key={id} aria-label={label} title={label} aria-pressed={style.shape === id} onClick={() => styleValue('shape', id)}>
                  {id === 'Dots' ? <CircleDot size={16} /> : <Square size={16} strokeWidth={id === 'Square' ? 2.8 : 1.5} />}
                </button>)}
              </div>
            </fieldset>
          </div>
          {style.mode !== 'Classic' && <div className="art-upload">
            <label className="field" htmlFor="artwork"><span>{style.mode === 'Logo' ? 'ارفع شعارًا أو صورة' : 'ارفع صورة أو رسمة'}</span>
              <input id="artwork" ref={upload} name="artwork" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => selectArt(event.target.files[0])} />
            </label>
            <div className="art-buttons"><button type="button" className="text-button" onClick={() => { setImage(makeExampleArt()); setImageName('صورة تجريبية'); setArtError(''); if (upload.current) upload.current.value = ''; }}><ImagePlus size={16} /> جرّب صورة</button>
              {image && <button type="button" className="text-button" onClick={() => { setImage(null); setImageName(''); if (upload.current) upload.current.value = ''; }}><X size={16} /> أزل الصورة</button>}</div>
            {imageName && <small>{imageName}</small>}
            {artError && <p className="error" role="alert">{artError}</p>}
          </div>}
          </div>
        </details>
        {published
          ? <a className="button primary wide" href={'#codes/' + published.id}>إدارة الرمز</a>
          : <button type="submit" className="button primary wide" disabled={busy}>{busy ? 'جارٍ النشر…' : 'انشر رمزًا قابلًا للتعديل'}</button>}
        {!published && <small className="publish-help">النشر يتيح لك تغيير الوجهة وتتبع المسحات.</small>}
        {error && <p className="error" role="alert" id="studio-error" ref={problem} tabIndex={-1}>{error}</p>}
      </form>
      <div className="preview-info">
          <div className="preview-actions">
            <button type="button" className="button secondary" onClick={verify}><ScanLine size={17} /> افحص القراءة</button>
            <button type="button" className="button secondary download" onClick={download}><Download size={17} /> تنزيل PNG</button>
          </div>
          <div className="preview-status" role="status">{check && <span className={check.ok ? 'success' : 'error'}>{check.ok && <Check size={16} />}{check.message}</span>}{note && <span>{note}</span>}</div>
      </div>
    </div>
  </section>;
}
