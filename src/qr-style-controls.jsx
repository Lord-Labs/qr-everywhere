import React from 'react';
import { Check, Eye, RotateCcw } from 'lucide-react';

const modules = [
  { id: 'Square', label: 'مربعات' },
  { id: 'Rounded', label: 'زوايا مستديرة' },
  { id: 'Dots', label: 'نقاط' },
  { id: 'Diamond', label: 'مُعيّن' },
  { id: 'Hexagon', label: 'سداسي' },
  { id: 'Chamfer', label: 'ثماني' },
  { id: 'Horizontal', label: 'كبسولة أفقية' },
  { id: 'Vertical', label: 'كبسولة رأسية' },
  { id: 'Petal', label: 'بتلات' },
];

const frames = [
  { id: 'Square', label: 'إطار مربّع' },
  { id: 'Soft', label: 'إطار بزوايا ناعمة' },
  { id: 'Chamfer', label: 'إطار ثماني' },
  { id: 'RoundFrame', label: 'إطار مستدير' },
];
const centers = [
  { id: 'Square', label: 'مركز مربّع' },
  { id: 'Rounded', label: 'مركز ناعم' },
  { id: 'Chamfer', label: 'مركز ثماني' },
  { id: 'RoundFrame', label: 'مركز مستدير' },
];

const inks = [
  ['#171717', 'أسود حبري'], ['#4b6353', 'أخضر مريمي'], ['#185642', 'أخضر صنوبر'],
  ['#603f6d', 'أرجواني'], ['#193e69', 'كحلي'], ['#8c3f34', 'نحاسي'],
  ['#71334a', 'توتي'], ['#383f4d', 'رمادي أردوازي'],
];

const papers = [
  ['#ffffff', 'أبيض'], ['#f7efe2', 'عاجي'], ['#e8f2e9', 'أخضر ثلجي'],
  ['#e9f2fa', 'أزرق ثلجي'], ['#f1eaf8', 'لافندر'], ['#f6ede9', 'وردي ثلجي'],
];

const gradients = [
  ['Solid', 'لون واحد'], ['Horizontal', 'تدرّج أفقي'], ['Vertical', 'تدرّج رأسي'],
  ['Diagonal', 'تدرّج مائل'], ['Radial', 'تدرّج دائري'],
];

const presets = [
  { label: 'حبر وورق', look: { ink: '#171717', shape: 'Square' } },
  { label: 'حديقة', look: { ink: '#185642', paper: '#e8f2e9', shape: 'Petal', finderFrame: 'Soft', finderCenter: 'Rounded' } },
  { label: 'موجة', look: { ink: '#123654', inkEnd: '#195b59', paper: '#e9f2fa', gradient: 'Diagonal', shape: 'Horizontal', finderFrame: 'RoundFrame', finderCenter: 'Rounded' } },
  { label: 'توت', look: { ink: '#522d65', inkEnd: '#79334f', paper: '#f1eaf8', gradient: 'Vertical', shape: 'Dots', finderFrame: 'Soft', finderCenter: 'RoundFrame' } },
  { label: 'نحاس', look: { ink: '#72392b', paper: '#f7efe2', shape: 'Chamfer', finderFrame: 'Chamfer', finderCenter: 'Chamfer' } },
  { label: 'أردواز', look: { ink: '#2f3d4e', inkEnd: '#4b3357', gradient: 'Radial', shape: 'Hexagon', finderFrame: 'Chamfer', finderCenter: 'Square' } },
];

function ShapePicker({ legend, options, value, change, variant = 'module' }) {
  return <fieldset className="design-picker">
    <legend>{legend}</legend>
    <div className="design-grid">
      {options.map(({ id, label }) => <button type="button" key={id} aria-pressed={value === id} onClick={() => change(id)}>
        <span className={'shape-sample ' + variant} data-shape={id} aria-hidden="true" />
        <span>{label}</span>
      </button>)}
    </div>
  </fieldset>;
}

function ColorPicker({ legend, colors, value, change, paper = false }) {
  const custom = paper ? 'لون خلفية مخصص' : 'لون مخصص';
  return <fieldset className="design-picker">
    <legend>{legend}</legend>
    <div className={'swatches' + (paper ? ' paper-swatches' : '')}>
      {colors.map(([color, label]) => <button type="button" key={color} title={label} aria-label={label} aria-pressed={color === value}
        className="swatch" style={{ '--swatch': color }} onClick={() => change(color)}>
        {color === value && <Check size={15} aria-hidden="true" />}
      </button>)}
      <label className="custom-ink" title={custom}>
        <span className="visually-hidden">{custom}</span>
        <input type="color" value={value} onChange={(event) => change(event.target.value)} />
      </label>
    </div>
  </fieldset>;
}

function ColorField({ label, value, change }) {
  return <label className="field design-color-field">
    <span>{label}</span>
    <input type="color" value={value} onChange={(event) => change(event.target.value)} />
  </label>;
}

export function QrStyleControls({ style, change, applyPreset, reset }) {
  const separateFinderColors = style.finderInk !== null;
  return <>
    <fieldset className="design-group design-picker">
      <legend>قوالب سريعة</legend>
      <div className="preset-grid">
        {presets.map(({ label, look }) => <button key={label} type="button" className="preset-button" onClick={() => applyPreset(look)}>
          <span className="preset-sample" style={{ '--preset-ink': look.ink, '--preset-end': look.inkEnd ?? look.ink, '--preset-paper': look.paper ?? '#fff' }} aria-hidden="true" />
          {label}
        </button>)}
      </div>
      <div className="design-tools">
        <button className="text-button" type="button" onClick={reset}><RotateCcw size={15} aria-hidden="true" /> استعد الشكل الأصلي</button>
        <a className="text-button design-preview-link" href="#qr-preview"><Eye size={16} aria-hidden="true" /> شوف المعاينة</a>
      </div>
    </fieldset>

    <div className="design-group">
      <ShapePicker legend="شكل الوحدات" options={modules} value={style.shape} change={(shape) => change('shape', shape)} />
    </div>

    <div className="design-group design-colors">
      <ColorPicker legend="لون الرمز" colors={inks} value={style.ink} change={(ink) => change('ink', ink)} />
      <ColorPicker legend="لون الخلفية" colors={papers} value={style.paper} change={(paper) => change('paper', paper)} paper />
      <div className="design-field-grid">
        <label className="field">
          <span>اتجاه التدرّج</span>
          <select value={style.gradient} onChange={(event) => change('gradient', event.target.value)}>
            {gradients.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {style.gradient !== 'Solid' && <ColorField label="لون نهاية التدرّج" value={style.inkEnd} change={(color) => change('inkEnd', color)} />}
      </div>
    </div>

    <details className="design-group finder-settings">
      <summary>زوايا المسح والهوامش</summary>
      <div className="design-options">
        <ShapePicker legend="إطار زاوية المسح" options={frames} value={style.finderFrame} change={(shape) => change('finderFrame', shape)} variant="finder" />
        <ShapePicker legend="مركز زاوية المسح" options={centers} value={style.finderCenter} change={(shape) => change('finderCenter', shape)} />
        <label className="design-checkbox">
          <input type="checkbox" checked={separateFinderColors} onChange={(event) => change('finderInk', event.target.checked ? style.ink : null)} />
          ألوان خاصة لزوايا المسح
        </label>
        {separateFinderColors && <div className="design-field-grid">
          <ColorField label="لون الإطار" value={style.finderInk} change={(color) => change('finderInk', color)} />
          <ColorField label="لون المركز" value={style.finderCenterInk ?? style.finderInk} change={(color) => change('finderCenterInk', color)} />
        </div>}
        <label className="field">
          <span>الهامش حول الرمز</span>
          <select value={style.margin} onChange={(event) => change('margin', Number(event.target.value))}>
            <option value="4">قياسي · ٤ وحدات</option>
            <option value="6">متوسط · ٦ وحدات</option>
            <option value="8">واسع · ٨ وحدات</option>
            <option value="10">واسع جدًا · ١٠ وحدات</option>
          </select>
        </label>
      </div>
    </details>
  </>;
}

export function LogoOptions({ style, change }) {
  return <div className="design-field-grid">
    <label className="field"><span>حجم الشعار</span>
      <select value={style.logoSize} onChange={(event) => change('logoSize', Number(event.target.value))}>
        <option value="10">صغير · ١٠٪</option>
        <option value="14">متوسط · ١٤٪</option>
        <option value="18">كبير · ١٨٪</option>
      </select>
    </label>
    <label className="field"><span>قصّ الشعار</span>
      <select value={style.logoShape} onChange={(event) => change('logoShape', event.target.value)}>
        <option value="Rounded">بزوايا مستديرة</option>
        <option value="Square">مربّع</option>
        <option value="Circle">دائري</option>
      </select>
    </label>
  </div>;
}
