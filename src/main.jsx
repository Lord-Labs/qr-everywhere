import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowUpRight, ChevronDown, Layers, QrCode, ScanLine, Shuffle } from 'lucide-react';
import '@fontsource-variable/dm-sans/wght.css';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import { Editor } from './editor.jsx';
import { Dashboard } from './dashboard.jsx';
import { makeExampleArt, paintQr } from './qr.js';
import './styles.css';

const features = [
  { icon: Layers, title: 'Make it recognizable.', copy: 'Use your colors, put a logo in the center, or blend an image into the pattern itself.' },
  { icon: Shuffle, title: 'Print once. Update anytime.', copy: 'Swap a link, file, or contact from your workspace. The printed code keeps opening the latest destination.' },
  { icon: Activity, title: 'See what gets opened.', copy: 'Check total opens and a seven-day breakdown for each published code.' },
];

const questions = [
  ['Can I change the destination after printing?', 'Yes. Choose “Publish editable QR” before you download and print it. You can change its destination under My codes. A direct-link PNG keeps the original address.'],
  ['Can I put my own picture inside the code?', 'Yes. Choose Logo for a centered image, or Image blend to weave the image through the pattern. Test the finished design, then try a printed sample with your phone before a large print run.'],
  ['What can a QR open?', 'A website, a PDF or image up to 8 MB, or a contact card people can save to their phone. Shared files and contact cards are accessible to anyone with the scan link.'],
  ['How do I get back to my codes?', 'Open My codes in the same browser. To use another browser, copy your workspace key under Workspace access and restore it there. Keep the key private so only you can manage your codes.'],
];

function HeroArtwork() {
  const main = useRef(null);
  const small = useRef(null);
  useEffect(() => {
    paintQr(main.current, 'https://qr.lordlabs.tech/', { ink: '#251a40', paper: '#f2eaff', shape: 'Rounded', mode: 'Image blend' }, makeExampleArt(), 0.86);
    paintQr(small.current, 'https://qr.lordlabs.tech/', { ink: '#1f1c27', paper: '#fcfbf7', shape: 'Square', mode: 'Classic' });
  }, []);
  return <div className="hero-art" aria-hidden="true">
    <div className="hero-field" />
    <div className="poster poster-small"><canvas ref={small} /></div>
    <div className="poster poster-main"><canvas ref={main} /><div className="poster-caption"><ScanLine size={14} /><span>SCAN ME</span></div></div>
  </div>;
}

function Header({ workspace }) {
  return <header className="header"><div className="wrap nav">
    <a className="brand" href="#" aria-label="QR Everywhere home"><img src="/mark.svg" alt="" width="33" height="33" /><span>QR Everywhere</span></a>
    <nav aria-label="Main navigation"><a className="nav-text" href="#features">Features</a><a className="nav-text" href="#faq">FAQ</a>
      <a className="button nav-button" href="#codes" aria-current={workspace ? 'page' : undefined}><QrCode size={17} /> My codes</a>
    </nav>
  </div></header>;
}

function Footer() {
  return <footer className="footer"><div className="wrap footer-body">
    <a className="brand" href="#"><img src="/mark.svg" alt="" width="28" height="28" /><span>QR Everywhere</span></a>
    <a className="labs" href="https://lordlabs.tech/">A Lord Labs project <ArrowUpRight size={14} /></a>
    <a href="https://github.com/Lord-Labs/qr-everywhere">Source code <ArrowUpRight size={14} /></a>
  </div></footer>;
}

function Home() {
  return <main id="main">
    <section className="hero wrap" aria-labelledby="hero-title">
      <div className="hero-copy">
        <a className="kicker hero-kicker" href="https://lordlabs.tech/"><span /> A LORD LABS PROJECT</a>
        <h1 id="hero-title">Make a QR code<br /> <em>worth scanning.</em></h1>
        <p>Design a QR that looks like you. Give it any link, file, or contact, and change where it goes whenever you need to.</p>
        <a className="button primary hero-button" href="#studio"><ScanLine size={18} /> Create a QR code</a>
      </div>
      <HeroArtwork />
    </section>
    <Editor />
    <section className="wrap features" id="features" aria-labelledby="features-title">
      <div className="section-lead"><div><span className="kicker">AFTER YOU PRINT</span><h2 id="features-title">More than a square.</h2></div></div>
      <div className="feature-grid">{features.map(({ icon: Icon, title, copy }) => <article key={title}><span className="feature-icon"><Icon size={22} /></span><h3>{title}</h3><p>{copy}</p></article>)}</div>
    </section>
    <section className="wrap faq" id="faq" aria-labelledby="faq-title">
      <div><span className="kicker">GOOD TO KNOW</span><h2 id="faq-title">A few answers.</h2></div>
      <div>{questions.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={19} /></summary><p>{answer}</p></details>)}</div>
    </section>
  </main>;
}

function App() {
  const [hash, setHash] = useState(location.hash);
  const codes = /^#codes(?:\/([A-Za-z0-9_-]{14}))?$/.exec(hash);
  useEffect(() => {
    const onHash = () => setHash(location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => {
    if (codes) return;
    const target = hash === '#studio' || hash === '#features' || hash === '#faq' ? document.getElementById(hash.slice(1)) : null;
    if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
    if (!hash) window.scrollTo({ top: 0 });
  }, [hash]);
  return <><a href="#main" className="skip">Skip to content</a><Header workspace={!!codes} />{codes ? <Dashboard id={codes[1]} /> : <Home />}<Footer /></>;
}

createRoot(document.getElementById('root')).render(<App />);
