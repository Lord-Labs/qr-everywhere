import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, CircleDot, Download, FileText, ImagePlus, Link2, ScanLine, SlidersHorizontal, Square, UserRound, X } from 'lucide-react';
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

export function Editor({ username, onSignIn }) {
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
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const canvas = useRef(null);
  const upload = useRef(null);
  const form = useRef(null);
  const problem = useRef(null);

  let staticTarget = '';
  if (kind === 'link') {
    try { staticTarget = destination('link', values).url; } catch { /* Keep the sample preview while the link is incomplete. */ }
  }
  const publishedTarget = published ? scanUrl(published.id) : '';
  const previewTarget = publishedTarget || staticTarget || new URL('/studio/', location.origin).href;

  function reset() {
    setPublished(null);
    setNote('');
    setError('');
  }

  function value(name, nextValue) {
    setValues((previous) => ({ ...previous, [name]: nextValue }));
    reset();
  }

  function styleValue(name, nextValue) {
    setStyle((previous) => ({ ...previous, [name]: nextValue }));
    setNote('');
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
      setImage(await readArtwork(file));
      setImageName(file.name);
      setArtError('');
    } catch (issue) { setArtError(issue.message); }
  }

  function verify(target = previewTarget) {
    try {
      const attempts = style.mode === 'Image blend' && image ? [0.78, 0.87, 0.94, 1] : [1];
      for (const strength of attempts) {
        paintQr(canvas.current, target, style, image, strength);
        if (verifyQr(canvas.current, target)) {
          setCheck({ ok: true, message: 'الرمز قابل للقراءة.' });
          return true;
        }
      }
      setCheck({ ok: false, message: 'تعذّرت قراءة الرمز. جرّب لونًا أغمق أو تصميمًا أبسط.' });
    } catch {
      setCheck({ ok: false, message: 'تعذّرت قراءة المعاينة. راجع الوجهة ونمط التصميم.' });
    }
    return false;
  }

  function codeTitle() {
    if (title.trim()) return title.trim();
    if (kind === 'file') return values.file?.name?.slice(0, 80) || 'ملف مشترك';
    if (kind === 'contact') return values.name?.trim()?.slice(0, 80) || 'جهة اتصال';
    return staticTarget ? new URL(staticTarget).hostname.slice(0, 80) : 'رمز QR';
  }

  async function publish() {
    const result = await api('', 'POST', formBody(codeTitle(), kind, values));
    setPublished(result);
    return result;
  }

  function showError(issue) {
    setError(arabicError(issue.message));
    requestAnimationFrame(() => problem.current?.focus());
  }

  async function download(event) {
    event.preventDefault();
    if (busy) return;
    if (kind === 'link' && !staticTarget && !published) {
      showError(new Error('أدخل رابطًا صالحًا لتنزيل الرمز.'));
      return;
    }
    setBusy('download');
    setError('');
    setNote('');
    try {
      const saved = published || (kind !== 'link' && await publish());
      const target = saved ? scanUrl(saved.id) : staticTarget;
      if (!verify(target)) return;
      await exportPng(canvas.current, saved?.title || codeTitle());
      setNote(saved ? 'تم تنزيل الرمز المحفوظ.' : 'تم تنزيل الرمز.');
    } catch (issue) { showError(issue); }
    finally { setBusy(''); }
  }

  async function save() {
    if (busy || published || !form.current.reportValidity()) return;
    setBusy('save');
    setError('');
    setNote('');
    try {
      await publish();
      setNote('تم الحفظ في «رموزي». نزّل هذه النسخة لو هتغيّر الوجهة بعد الطباعة.');
    } catch (issue) { showError(issue); }
    finally { setBusy(''); }
  }

  return <section className="studio wrap" id="studio" aria-labelledby="studio-title">
    <div className="studio-lead">
      <h1 id="studio-title" className="studio-title">أنشئ رمز QR</h1>
      <p>اختر وجهة الرمز ونزّله.</p>
    </div>
    <div className="studio-card">
      <form className="settings" ref={form} onSubmit={download} action="/api/codes" method="post" aria-label="محرر رمز QR">
        <fieldset className="editor-fields" disabled={Boolean(busy)}>
          <legend className="visually-hidden">إعدادات الرمز</legend>
          <OptionRow legend="نوع الوجهة" name="new-kind" options={kinds} selected={kind} onChange={(next) => { setKind(next); reset(); }} />
          <DestinationFields kind={kind} values={values} update={value} prefix="studio-" invalid={!!error} errorId="studio-error" />
          <details className="style-block">
            <summary><SlidersHorizontal size={18} aria-hidden="true" /> خصّص التصميم</summary>
            <div className="panel-block style-fields">
              <OptionRow legend="نمط التصميم" name="style-mode" options={modes} selected={style.mode} onChange={(next) => styleValue('mode', next)} />
              <div className="design-row">
                <fieldset className="color-set">
                  <legend>لون الرمز</legend>
                  <div className="swatches">
                    {swatches.map((color, index) => <button type="button" key={color} title={colorNames[index]} aria-label={colorNames[index]}
                      aria-pressed={style.ink === color} className="swatch" style={{ '--swatch': color }} onClick={() => styleValue('ink', color)}>{style.ink === color && <Check size={15} />}</button>)}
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
              <label className="field" htmlFor="studio-title-input"><span>اسم الرمز <small>(اختياري)</small></span>
                <input id="studio-title-input" name="title" type="text" maxLength={80} dir="auto" placeholder="مثال: قائمة الصيف" value={title} onChange={(event) => setTitle(event.target.value)} />
              </label>
            </div>
          </details>
        </fieldset>
        <div className="editor-actions">
          <button type="submit" className="button primary" disabled={Boolean(busy)}><Download size={19} aria-hidden="true" /> {busy === 'download' ? 'جارٍ التنزيل…' : 'نزّل الرمز PNG'}</button>
          {published
            ? <a className="button secondary" href={'#codes/' + published.id}>إدارة الرمز</a>
            : kind === 'link' && <button type="button" className="button secondary" disabled={Boolean(busy)} onClick={save}><Bookmark size={17} aria-hidden="true" /> {busy === 'save' ? 'جارٍ الحفظ…' : 'احفظه للتعديل'}</button>}
        </div>
        <div className="editor-feedback" role="status">{note}</div>
        {error && <p className="error" role="alert" id="studio-error" ref={problem} tabIndex={-1}>{error}</p>}
        {published && !username && <p className="save-access">لفتح رموزك على أي جهاز، <button type="button" className="text-button" onClick={onSignIn}>سجّل الدخول</button>.</p>}
      </form>
      <div className="preview-panel">
        <div className="preview-top"><span><span className="preview-indicator" /> المعاينة</span><span>{published ? 'قابل للتعديل' : staticTarget ? 'رابط مباشر' : 'تجريبي'}</span></div>
        <div className="preview-stage"><div className="preview-paper"><canvas ref={canvas} aria-label="معاينة رمز QR" role="img" /></div></div>
        <div className="preview-bottom">
          <span dir="auto" className="preview-target" title={publishedTarget || staticTarget}>{publishedTarget || staticTarget ? previewTarget.replace(/^https?:\/\//, '') : 'بانتظار الوجهة'}</span>
          <button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => verify()}><ScanLine size={17} aria-hidden="true" /> افحص القراءة</button>
        </div>
        {check && <p className={check.ok ? 'preview-status success' : 'preview-status error'} role="status">{check.message}</p>}
      </div>
    </div>
  </section>;
}
