import React, { useState } from 'react';
import { Activity, ArrowUpRight, ChevronDown, Link2, Paintbrush, Shuffle } from 'lucide-react';
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion, useSpring } from 'motion/react';
import './landing.css';

const features = [
  { icon: Paintbrush, title: 'صمّمه بطريقتك', copy: 'اختَر الألوان، وأضف شعارك أو ادمج صورتك في تصميم الرمز.' },
  { icon: Shuffle, title: 'غيّر الوجهة بعد الطباعة', copy: 'بدّل الرابط أو الملف أو جهة الاتصال متى احتجت.' },
  { icon: Activity, title: 'تابع المسحات', copy: 'شاهد إجمالي مرات الفتح ونشاط كل يوم خلال آخر أسبوع.' },
];

const captures = [
  { id: 'design', label: 'التصميم', icon: Paintbrush, alt: 'استوديو تصميم رمز QR مع معاينة مباشرة', caption: 'خصّص الرمز، افحص قراءته، ونزّله بصيغة PNG.' },
  { id: 'destination', label: 'تعديل الوجهة', icon: Link2, alt: 'تعديل وجهة رمز منشور مع رابط مسح ثابت', caption: 'تقدر تعدّل الوجهة وتحتفظ برابط المسح نفسه.' },
  { id: 'activity', label: 'الإحصائيات', icon: Activity, alt: 'لوحة إحصائيات تعرض المسحات خلال آخر سبعة أيام', caption: 'المعاينة تعرض نشاط المسح ببيانات تجريبية.' },
];

const questions = [
  ['أقدر أغيّر الوجهة بعد الطباعة؟', 'أيوه. انشر رمزًا قابلًا للتعديل قبل الطباعة، وبعدها غيّر الوجهة من «رموزي» في أي وقت.'],
  ['أقدر أضيف صورتي أو شعاري؟', 'أيوه. حط الصورة في منتصف الرمز أو ادمجها مع التصميم. استخدم «افحص القراءة» قبل التنزيل، وجرّب نسخة مطبوعة قبل طباعة كميات كبيرة.'],
  ['الرمز ممكن يفتح إيه؟', 'رابط موقع، أو ملف PDF أو صورة حتى ٨ ميغابايت، أو بطاقة جهة اتصال يمكن حفظها على الهاتف. أي شخص معه رابط المسح يمكنه فتح ما تشاركه.'],
  ['محتاج حساب علشان أبدأ؟', 'تقدر تنشئ وتدير رموزك كضيف في نفس المتصفح. لو حابب تفتحها من جهاز آخر، استخدم مفتاح مساحة العمل أو أنشئ حسابًا بمفتاح مرور.'],
];

const sceneSpring = { stiffness: 95, damping: 23, mass: .85 };

function Hero({ reduce }) {
  const x = useSpring(0, sceneSpring);
  const y = useSpring(0, sceneSpring);

  function followPointer(event) {
    if (event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    x.set(22 * ((event.clientX - bounds.left) / bounds.width - .5));
    y.set(13 * ((event.clientY - bounds.top) / bounds.height - .5));
  }

  function centerScene() {
    x.set(0);
    y.set(0);
  }

  return <section className="orbital-hero" aria-labelledby="hero-title"
    onPointerMove={reduce ? undefined : followPointer}
    onPointerLeave={reduce ? undefined : centerScene}
    onPointerCancel={reduce ? undefined : centerScene}>
    <m.picture className="orbit-scene" aria-hidden="true" style={reduce ? undefined : { x, y }}>
      <source srcSet="/media/twilight-valley-mobile.webp" media="(max-width: 46rem)" />
      <img src="/media/twilight-valley.webp" alt="" width="1536" height="1024" fetchPriority="high" />
    </m.picture>
    <div className="hero-copy wrap">
      <h1 id="hero-title">
        <span className="visually-hidden">رمز <bdi>QR</bdi> على ذوقك، يتغيّر بعد الطباعة</span>
        <img className="hero-title-first" src="/media/title-first.webp" width="1239" height="195" alt="" />
        <img className="hero-title-second" src="/media/title-second.webp" width="1089" height="188" alt="" />
      </h1>
      <p>صمّم رمزًا لرابط أو ملف أو جهة اتصال. غيّر وجهته في أي وقت وتابع عدد المسحات.</p>
      <a className="button hero-button" href="/studio/">أنشئ رمزك <ArrowUpRight size={19} aria-hidden="true" /></a>
    </div>
    <m.div className="horizon-screens wrap" initial={reduce ? false : { y: 22, opacity: .8 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: .66, ease: [.2, .65, .3, 1] }}>
      <figure className="screen-desktop">
        <div className="device-bar" aria-hidden="true"><span /><span /><span /></div>
        <img src="/media/studio-design.webp" width="1280" height="800" alt="معاينة حقيقية لاستوديو QR على الكمبيوتر" />
      </figure>
      <figure className="screen-phone">
        <img src="/media/studio-design-mobile.webp" width="390" height="844" alt="معاينة حقيقية لاستوديو QR على الهاتف" />
      </figure>
    </m.div>
  </section>;
}

function Gallery({ reduce }) {
  const [selected, select] = useState(0);
  const capture = captures[selected];
  const image = '/media/studio-' + capture.id;
  return <section className="product-gallery wrap" id="product" aria-labelledby="product-heading">
    <div className="orbital-section-title"><h2 id="product-heading">من داخل الاستوديو</h2></div>
    <div className="gallery-tabs" role="group" aria-label="اختر معاينة من الاستوديو">
      {captures.map(({ id, label, icon: Icon }, index) => <button key={id} type="button" aria-pressed={selected === index} onClick={() => select(index)}><Icon size={17} aria-hidden="true" /> {label}</button>)}
    </div>
    <figure className="real-capture">
      <AnimatePresence initial={false} mode="wait">
        <m.picture key={capture.id} initial={reduce ? false : { opacity: .55, y: 5 }} animate={{ opacity: 1, y: 0 }}
          exit={reduce ? {} : { opacity: 0, y: -4 }} transition={{ duration: reduce ? 0 : .17 }}>
          <source srcSet={image + '-mobile.webp'} media="(max-width: 46rem)" width="390" height="844" />
          <img src={image + '.webp'} width="1280" height="800" loading="lazy" decoding="async" alt={capture.alt} />
        </m.picture>
      </AnimatePresence>
      <figcaption role="status">{capture.caption}</figcaption>
    </figure>
  </section>;
}

export default function Home() {
  const reduce = useReducedMotion();
  return <LazyMotion features={domAnimation} strict><main id="main" className="landing">
    <Hero reduce={reduce} />
    <section className="wrap orbital-features" id="features" aria-label="مزايا الاستوديو">
      <div className="feature-grid">{features.map(({ icon: Icon, title, copy }, index) =>
        <m.article key={title} initial={reduce ? false : { opacity: .78, y: 8 }} whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: .2 }} transition={{ duration: reduce ? 0 : .32, delay: reduce ? 0 : .055 * index }}>
          <span className="feature-icon"><Icon size={21} aria-hidden="true" /></span><h2>{title}</h2><p>{copy}</p>
        </m.article>)}</div>
    </section>
    <Gallery reduce={reduce} />
    <section className="wrap faq" id="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">أسئلة شائعة</h2>
      <div>{questions.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={19} aria-hidden="true" /></summary><p>{answer}</p></details>)}</div>
    </section>
    <section className="print-scene" aria-labelledby="print-heading">
      <div className="wrap print-copy"><h2 id="print-heading">جاهز تعمل أول رمز؟</h2><a className="button hero-button" href="/studio/">افتح الاستوديو <ArrowUpRight size={18} aria-hidden="true" /></a></div>
    </section>
  </main></LazyMotion>;
}
