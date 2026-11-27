import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpLeft, ChartNoAxesColumn, ChevronDown, Link2, Palette, Repeat2, ScanLine } from 'lucide-react';
import { LazyMotion, domAnimation, m, useReducedMotion, useSpring } from 'motion/react';
import { initialStyle, paintQr } from './qr.js';
import './landing.css';

const demoStyles = [
  { key: 'classic', label: 'كلاسيكي', ink: '#242338', shape: 'Square', mode: 'Classic' },
  { key: 'dots', label: 'نقاط', ink: '#352cc9', shape: 'Dots', mode: 'Classic' },
  { key: 'logo', label: 'مع شعار', ink: '#352cc9', shape: 'Rounded', mode: 'Logo' },
];

function Demo() {
  const [selected, select] = useState(1);
  const [logo, setLogo] = useState(null);
  const reduceMotion = useReducedMotion();
  const x = useSpring(0, { stiffness: 145, damping: 24 });
  const y = useSpring(0, { stiffness: 145, damping: 24 });
  const canvas = useRef(null);
  useEffect(() => {
    let active = true;
    const image = new Image();
    image.src = '/media/scanner-icon.webp';
    image.decode().then(() => { if (active) setLogo(image); }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    paintQr(canvas.current, new URL('/studio/', location.origin).href, { ...initialStyle, ...demoStyles[selected] }, logo);
  }, [selected, logo]);

  function move(event) {
    if (reduceMotion || event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    x.set(((event.clientX - bounds.left) / bounds.width - .5) * 22);
    y.set(((event.clientY - bounds.top) / bounds.height - .5) * 22);
  }
  function reset() {
    x.set(0);
    y.set(0);
  }
  return <div className="hero-demo" onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset}>
    <div className="demo-orbit" aria-hidden="true" />
    <div className="demo-card">
      <div className="demo-top"><span><ScanLine size={17} aria-hidden="true" /> جرّب شكل الرمز</span></div>
      <canvas ref={canvas} role="img" aria-label="رمز QR تجريبي يفتح الاستوديو" />
      <div className="demo-modes" role="group" aria-label="شكل الرمز التجريبي">
        {demoStyles.map(({ key, label }, index) => <button key={key} type="button" aria-pressed={selected === index} onClick={() => select(index)}>{label}</button>)}
      </div>
    </div>
    <m.div className="demo-sticker" aria-hidden="true" style={reduceMotion ? undefined : { x, y }}>
      <img src="/media/scanner-icon.webp" width="512" height="512" alt="" />
    </m.div>
    <span className="demo-caption"><Link2 size={15} aria-hidden="true" /> <bdi>qr.lordlabs.tech</bdi></span>
  </div>;
}

const features = [
  { icon: Palette, title: 'خليه شبهك', copy: 'اختَر اللون وشكل النقاط، وحط شعارك في المنتصف أو ادمج صورة في الرمز.' },
  { icon: Repeat2, title: 'اطبع مرة واحدة', copy: 'احفظ رمزًا قابلًا للتعديل. لما الرابط أو الملف يتغيّر، حدّثه من «رموزي».' },
  { icon: ChartNoAxesColumn, title: 'تابع مرات المسح', copy: 'شوف إجمالي الفتحات ونشاط كل يوم خلال آخر أسبوع.' },
];
const questions = [
  ['أقدر أنزّل رمز من غير حساب؟', 'أيوه. لأي رابط، تقدر تنزّل PNG مباشرة. حفظ رمز قابل للتعديل يتيح لك تغيير الوجهة ومتابعة المسحات.'],
  ['إيه الوجهات اللي أقدر أشاركها؟', 'رابط، ملف PDF أو صورة حتى ٨ ميغابايت، أو بطاقة جهة اتصال. أي شخص معه رابط المسح يقدر يفتح الوجهة.'],
  ['هل الشعار أو الصورة بيأثروا على القراءة؟', 'الاستوديو بيفحص الرمز قبل التنزيل. لو هتطبع كمية كبيرة، جرّب مسح نسخة مطبوعة الأول.'],
];

export default function Home() {
  return <LazyMotion features={domAnimation} strict><main id="main" className="landing">
    <section className="brand-hero wrap" aria-labelledby="hero-title">
      <div className="hero-copy">
        <h1 id="hero-title">
          <span className="visually-hidden">رمز صغير. يوصّل لأي شيء.</span>
          <img src="/media/headline-first.webp" width="590" height="164" alt="" />
          <img src="/media/headline-second.webp" width="978" height="214" alt="" />
        </h1>
        <p>حوّل رابطًا أو ملفًا أو جهة اتصال إلى رمز QR بتصميمك. اطبعه، غيّر وجهته، وتابع المسحات.</p>
        <div className="hero-actions">
          <a className="button primary" href="/studio/">أنشئ رمزًا <ArrowUpLeft size={19} aria-hidden="true" /></a>
          <a className="text-button hero-secondary" href="#features">شوف المزايا <ArrowDown size={16} aria-hidden="true" /></a>
        </div>
      </div>
      <div id="product"><Demo /></div>
    </section>
    <section className="home-features wrap" id="features" aria-label="مزايا QR Everywhere">
      {features.map(({ icon: Icon, title, copy }) =>
        <article key={title}><span className="feature-icon"><Icon size={22} aria-hidden="true" /></span><h2>{title}</h2><p>{copy}</p></article>)}
    </section>
    <section className="wrap faq" id="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">أسئلة شائعة</h2>
      <div>{questions.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={19} aria-hidden="true" /></summary><p>{answer}</p></details>)}</div>
    </section>
    <section className="wrap closing" aria-labelledby="closing-title">
      <div><h2 id="closing-title">عندك حاجة عايز تشاركها؟</h2><a className="button" href="/studio/">افتح الاستوديو <ArrowUpLeft size={18} aria-hidden="true" /></a></div>
      <img src="/media/scanner-icon.webp" width="512" height="512" loading="lazy" alt="" />
    </section>
  </main></LazyMotion>;
}
