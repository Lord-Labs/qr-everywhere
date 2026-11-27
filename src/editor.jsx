import React, { useEffect, useRef, useState } from 'react';
import { Check, CircleDot, Download, FileText, ImagePlus, Link2, ScanLine, Square, UserRound, X } from 'lucide-react';
import { api, scanUrl } from './api.js';
import { destination, maxFileBytes } from '../worker/model.mjs';
import { exportPng, initialStyle, makeExampleArt, paintQr, readArtwork, swatches, verifyQr } from './qr.js';

export const kinds = [
  { id: 'link', label: 'Link', icon: Link2 },
  { id: 'file', label: 'File', icon: FileText },
  { id: 'contact', label: 'Contact', icon: UserRound },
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
  if (kind === 'link') return field('url', 'Destination URL', {
    placeholder: 'https://example.com', required: true, type: 'text', inputMode: 'url', autoComplete: 'url',
    autoCorrect: 'off', autoCapitalize: 'none', spellCheck: false, maxLength: 2000,
  });
  if (kind === 'file') return <div className="field">
    <label htmlFor={prefix + 'file'}>File to share</label>
    <input id={prefix + 'file'} name="file" type="file" required={!values.filename}
      accept="application/pdf,image/png,image/jpeg,image/webp" aria-describedby={prefix + 'file-help' + (invalid ? ' ' + errorId : '')}
      aria-invalid={invalid || undefined} onChange={(event) => update('file', event.target.files[0] ?? null)} />
    <small id={prefix + 'file-help'}>{values.filename ? 'Current file: ' + values.filename + '. Choose a replacement to update it.' : 'PDF, PNG, JPG or WebP · up to 8 MB.'}</small>
  </div>;
  return <div className="contact-fields">
    {field('name', 'Full name', { required: true, autoComplete: 'name', maxLength: 120, placeholder: 'Jamie Park' })}
    {field('organization', 'Organization (optional)', { autoComplete: 'organization', maxLength: 120, placeholder: 'Studio name' })}
    {field('email', 'Email', { type: 'email', autoComplete: 'email', maxLength: 200, placeholder: 'jamie@example.com' })}
    {field('phone', 'Phone', { type: 'tel', autoComplete: 'tel', maxLength: 50, placeholder: '+20 100 000 0000' })}
    <small>Add a phone number or an email.</small>
  </div>;
}

export function formBody(title, kind, values) {
  const body = new FormData();
  body.set('title', title.trim());
  body.set('kind', kind);
  if (kind === 'link') body.set('url', destination(kind, values).url);
  if (kind === 'contact') Object.entries(destination(kind, values)).forEach(([key, value]) => body.set(key, value));
  if (kind === 'file') {
    if (!values.file && !values.filename) throw new Error('Choose a file to share.');
    if (values.file?.size > maxFileBytes) throw new Error('Choose a file up to 8 MB.');
    if (values.file) body.set('file', values.file);
  }
  return body;
}

const modes = ['Classic', 'Logo', 'Image blend'].map((mode) => ({ id: mode, label: mode }));
const shapes = ['Square', 'Rounded', 'Dots'];
const colorNames = ['Ink black', 'Violet', 'Pine', 'Clay', 'Navy'];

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
  const canvas = useRef(null);
  const upload = useRef(null);
  const form = useRef(null);
  const problem = useRef(null);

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
      setCheck({ ok: false, message: 'This address is too long for the current design.' });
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
          setCheck({ ok: true, message: strength > 0.78 && attempts.length > 1 ? 'Scan check passed with strengthened contrast.' : 'Scan check passed.' });
          return true;
        }
      }
      setCheck({ ok: false, message: 'Scan check failed. Try darker ink, lighter paper or a simpler style.' });
    } catch {
      setCheck({ ok: false, message: 'The preview couldn’t be read. Check the destination and style.' });
    }
    return false;
  }

  async function download() {
    if (!published && (kind !== 'link' || !staticTarget)) {
      setNote(kind === 'link' ? 'Enter a valid destination URL before downloading.' : 'Publish this code to download a QR for your ' + kind + '.');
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
      const fallback = ({ link: 'Website link', contact: values.name, file: values.file?.name })[kind] || 'My QR code';
      const result = await api('', 'POST', formBody(title.trim() || fallback.slice(0, 80), kind, values));
      setPublished(result);
      setCheck(null);
      setNote('Your editable QR code is live. Download this version for printing.');
    } catch (issue) {
      setError(issue.message);
      requestAnimationFrame(() => problem.current?.focus());
    } finally { setBusy(false); }
  }

  return <section className="studio wrap" id="studio" aria-labelledby="studio-title">
    <div className="section-lead studio-lead"><div><span className="kicker">THE STUDIO</span><h2 id="studio-title">Make it yours.</h2></div>
      <p>Build a code for a link, a file, or someone worth meeting.</p></div>
    <div className="studio-card">
      <form className="settings" ref={form} onSubmit={publish} action="/api/codes" method="post" aria-label="QR code editor">
        <div className="panel-block">
          <h3>Destination</h3>
          <div className="field-label">What should it open?</div>
          <OptionRow legend="Destination type" name="new-kind" options={kinds} selected={kind} onChange={(next) => { setKind(next); setPublished(null); setNote(''); setError(''); }} />
          <DestinationFields kind={kind} values={values} update={value} prefix="studio-" invalid={!!error} errorId="studio-error" />
          <label className="field" htmlFor="studio-title-input"><span>Code name <small>(optional)</small></span>
            <input id="studio-title-input" name="title" type="text" maxLength={80} placeholder="e.g. Summer menu" value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
        </div>
        <div className="panel-block style-block">
          <h3>Design</h3>
          <OptionRow legend="Artwork style" name="style-mode" options={modes} selected={style.mode} onChange={(next) => styleValue('mode', next)} />
          <div className="design-row">
            <fieldset className="color-set">
              <legend>Ink color</legend>
              <div className="swatches">
                {swatches.map((color, index) => <button type="button" key={color} title={colorNames[index]} aria-label={colorNames[index]}
                  aria-pressed={style.ink === color} className="swatch" style={{ '--ink': color }} onClick={() => styleValue('ink', color)}>{style.ink === color && <Check size={15} />}</button>)}
                <label className="custom-ink" title="Custom ink"><span className="visually-hidden">Custom ink color</span><input type="color" name="ink" value={style.ink} onChange={(event) => styleValue('ink', event.target.value)} /></label>
              </div>
            </fieldset>
            <fieldset className="shape-set">
              <legend>Pattern</legend>
              <div className="shape-options">
                {shapes.map((shape) => <button type="button" key={shape} aria-label={shape + ' modules'} title={shape} aria-pressed={style.shape === shape} onClick={() => styleValue('shape', shape)}>
                  {shape === 'Dots' ? <CircleDot size={16} /> : <Square size={16} strokeWidth={shape === 'Square' ? 2.8 : 1.5} />}
                </button>)}
              </div>
            </fieldset>
          </div>
          {style.mode !== 'Classic' && <div className="art-upload">
            <label className="field" htmlFor="artwork"><span>{style.mode === 'Logo' ? 'Upload a logo or photo' : 'Upload a photo or illustration'}</span>
              <input id="artwork" ref={upload} name="artwork" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => selectArt(event.target.files[0])} />
            </label>
            <div className="art-buttons"><button type="button" className="text-button" onClick={() => { setImage(makeExampleArt()); setImageName('Sample illustration'); setArtError(''); if (upload.current) upload.current.value = ''; }}><ImagePlus size={16} /> Try sample artwork</button>
              {image && <button type="button" className="text-button" onClick={() => { setImage(null); setImageName(''); if (upload.current) upload.current.value = ''; }}><X size={16} /> Remove image</button>}</div>
            {imageName && <small>{imageName}</small>}
            {artError && <p className="error" role="alert">{artError}</p>}
          </div>}
        </div>
        {published
          ? <a className="button primary wide" href={'#codes/' + published.id}>Manage this code</a>
          : <button type="submit" className="button primary wide" disabled={busy}>{busy ? 'Publishing…' : 'Publish editable QR'}</button>}
        {!published && <small className="publish-help">Publish for an editable destination and scan counts.</small>}
        {error && <p className="error" role="alert" id="studio-error" ref={problem} tabIndex={-1}>{error}</p>}
      </form>
      <div className="preview-panel">
        <div className="preview-top"><span><span className="preview-indicator" /> Live preview</span><span>{published ? 'Editable QR' : staticTarget ? 'Direct link' : 'Sample QR'}</span></div>
        <div className="preview-stage"><div className="preview-paper"><canvas ref={canvas} aria-label="Preview of the QR code" role="img" /></div></div>
        <div className="preview-info">
          <div className="preview-target"><Link2 aria-hidden="true" size={15} /> <span title={previewTarget}>{published || staticTarget ? previewTarget.replace(/^https?:\/\//, '') : 'Your destination appears here'}</span></div>
          <div className="preview-actions">
            <button type="button" className="button secondary" onClick={verify}><ScanLine size={17} /> Test scan</button>
            <button type="button" className="button secondary download" onClick={download}><Download size={17} /> Download PNG</button>
          </div>
          <div className="preview-status" role="status">{check && <span className={check.ok ? 'success' : 'error'}>{check.ok && <Check size={16} />}{check.message}</span>}{note && <span>{note}</span>}</div>
        </div>
      </div>
    </div>
  </section>;
}
