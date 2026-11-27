import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUpLeft, ChartNoAxesColumn, ChevronDown, Expand, Link2, Palette, ScanLine } from 'lucide-react';
import './landing.css';

const features = [
  { icon: Link2, title: 'اختَر الوجهة', copy: 'شارك رابطًا أو ملفًا أو بطاقة جهة اتصال من رمز واحد.' },
  { icon: Palette, title: 'صمّم الرمز بطريقتك', copy: 'خصّص اللون وشكل الوحدات، وأضف شعارك لو حابب.' },
  { icon: ScanLine, title: 'افحصه ونزّله', copy: 'اتأكد إن الرمز بيتقري، ونزّل PNG للمشاركة أو الطباعة.' },
];

const screens = [
  { id: 'editor', icon: Palette, label: 'إنشاء الرمز', alt: 'استوديو QR يعرض حقل الرابط ومعاينة الرمز وأزرار التنزيل والحفظ', caption: 'الوجهة والمعاينة والتنزيل في شاشة واحدة.' },
  { id: 'report', icon: ChartNoAxesColumn, label: 'إدارة الرموز', alt: 'صفحة رمز محفوظ تعرض مخطط المسحات وخيارات تعديل الوجهة', caption: 'عدّل الوجهة بعد الطباعة وتابع نشاط كل رمز.' },
];

const questions = [
  ['أقدر أنزّل رمز من غير حساب؟', 'أيوه. تقدر تنزّل رمز لأي رابط بصيغة PNG مباشرة.'],
  ['أقدر أغيّر الوجهة بعد الطباعة؟', 'أيوه. احفظ الرمز للتعديل قبل الطباعة، وبعدها غيّر وجهته من «رموزي».'],
  ['إيه الملفات اللي أقدر أشاركها؟', 'PDF أو PNG أو JPG أو WebP بحجم يصل إلى ٨ ميغابايت.'],
];

function studioCapture(id) {
  return '/media/garden-' + id + '.webp';
}

function ProductScreen({ screen, lazy = false }) {
  return <picture>
    <source media="(max-width: 42rem)" srcSet={studioCapture(screen.id + '-mobile')} width="390" height="680" />
    <img src={studioCapture(screen.id)} width="1180" height="620" alt={screen.alt} fetchPriority={lazy ? undefined : 'high'} loading={lazy ? 'lazy' : undefined} decoding={lazy ? 'async' : undefined} />
  </picture>;
}

function Gallery() {
  const [selected, setSelected] = useState(0);
  const screen = screens[selected];

  return <section className="wrap product-section" id="product" aria-labelledby="product-title">
    <div className="section-intro">
      <h2 id="product-title">جولة في الاستوديو</h2>
    </div>
    <div className="gallery">
      <div className="gallery-options" role="group" aria-label="شاشات الاستوديو">
        {screens.map(({ id, icon: Icon, label }, index) =>
          <button key={id} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
            <Icon size={17} aria-hidden="true" /> {label}
          </button>)}
      </div>
      <figure className="gallery-figure" aria-live="polite">
        <div className="screen-frame"><ProductScreen screen={screen} lazy /></div>
        <figcaption>
          <p>{screen.caption}</p>
          {['desktop', 'mobile'].map((layout) =>
            <a key={layout} className={'text-button full-image-' + layout}
              href={studioCapture(screen.id + (layout === 'mobile' ? '-mobile' : ''))} target="_blank" rel="noreferrer">
              <Expand size={16} aria-hidden="true" /> الصورة بالحجم الكامل
            </a>)}
        </figcaption>
      </figure>
    </div>
  </section>;
}

export default function Home() {
  useEffect(() => {
    const section = location.hash.slice(1);
    if (section === 'features' || section === 'product') document.getElementById(section)?.scrollIntoView();
  }, []);

  return <main id="main" className="landing">
    <section className="orbital-opening" aria-labelledby="hero-heading">
      <picture className="hero-scene" aria-hidden="true">
        <source media="(max-width: 42rem)" srcSet="/media/morning-hills-mobile.webp" width="600" height="941" />
        <img src="/media/morning-hills.webp" width="1672" height="941" fetchPriority="high" alt="" />
      </picture>
      <div className="hero-copy wrap">
        <h1 id="hero-heading"><span>رمز واحد.</span> <span>يفتح أي وجهة.</span></h1>
        <p>صمّم رمز QR لرابط أو ملف أو جهة اتصال. شاركه، وغيّر وجهته حتى بعد الطباعة.</p>
        <div className="hero-actions">
          <a className="button primary" href="/studio/">أنشئ رمزًا <ArrowUpLeft size={18} aria-hidden="true" /></a>
          <a className="text-button hero-secondary" href="#product">جولة في الاستوديو <ArrowDown size={16} aria-hidden="true" /></a>
        </div>
      </div>
      <a href="/studio/" className="hero-screen screen-frame wrap" aria-label="افتح استوديو QR">
        <ProductScreen screen={screens[0]} />
      </a>
      <picture className="hero-foreground" aria-hidden="true">
        <source media="(max-width: 42rem)" srcSet="/media/meadow-edge-mobile.webp" width="824" height="248" />
        <img src="/media/meadow-edge.webp" width="1672" height="504" alt="" />
      </picture>
    </section>

    <section className="wrap workflow" id="features" aria-labelledby="workflow-heading">
      <div className="section-intro"><h2 id="workflow-heading">من الوجهة لأول مسحة</h2></div>
      <ul>
        {features.map(({ icon: Icon, title, copy }) => <li key={title}>
          <span className="feature-icon"><Icon size={23} aria-hidden="true" /></span>
          <h3>{title}</h3><p>{copy}</p>
        </li>)}
      </ul>
    </section>

    <Gallery />

    <section className="wrap faq" aria-labelledby="faq-title">
      <h2 id="faq-title">أسئلة شائعة</h2>
      <div>{questions.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={18} aria-hidden="true" /></summary><p>{answer}</p></details>)}</div>
    </section>

    <section className="closing" aria-labelledby="closing-title">
      <picture aria-hidden="true">
        <source media="(max-width: 42rem)" srcSet="/media/morning-hills-mobile.webp" />
        <img src="/media/morning-hills.webp" width="1672" height="941" loading="lazy" decoding="async" alt="" />
      </picture>
      <div className="wrap">
        <h2 id="closing-title">جاهز تعمل أول رمز؟</h2>
        <a className="button primary" href="/studio/">افتح الاستوديو <ArrowUpLeft size={18} aria-hidden="true" /></a>
      </div>
    </section>
  </main>;
}
