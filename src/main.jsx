import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight } from 'lucide-react';
import { SignIn } from './sign-in.jsx';
import { authRequest } from './api.js';
import './styles.css';

const Home = lazy(() => import('./home.jsx'));
const Editor = lazy(() => import('./editor.jsx').then(({ Editor }) => ({ default: Editor })));
const Dashboard = lazy(() => import('./dashboard.jsx').then(({ Dashboard }) => ({ default: Dashboard })));

function Header({ studio, workspace, username, onSignIn, onSignOut }) {
  return <header className={'header' + (studio ? '' : ' orbital-header')}><div className="wrap nav">
    <a className="brand" href="/" aria-label="QR Everywhere — الرئيسية"><img src="/mark.svg" alt="" width="31" height="31" /><span lang="en" dir="ltr">QR Everywhere</span></a>
    <nav aria-label="التنقّل الرئيسي">
      {!studio && <><a className="nav-text site-nav-text" href="#features">المزايا</a><a className="nav-text site-nav-text" href="#product">داخل الاستوديو</a></>}
      {studio && <a className="nav-text studio-create" href="/studio/">إنشاء</a>}
      <a className="nav-text" href="/studio/#codes" aria-current={workspace ? 'page' : undefined}>رموزي</a>
      {username ? <button className="nav-text nav-action" onClick={onSignOut} type="button">خروج</button>
        : <button className="nav-text nav-action" onClick={onSignIn} type="button">دخول</button>}
      {!studio && <a className="button orbital-nav-cta" href="/studio/">افتح الاستوديو</a>}
    </nav>
  </div></header>;
}

function Footer({ studio }) {
  return <footer className={'footer' + (studio ? '' : ' orbital-footer')}><div className="wrap footer-body">
    <a className="brand" href="/"><img src="/mark.svg" alt="" width="28" height="28" /><span lang="en" dir="ltr">QR Everywhere</span></a>
    <a className="labs" href="https://lordlabs.tech/" aria-label="مشروع من Lord Labs"><img src={studio ? '/media/lord-labs.svg' : '/media/lord-labs-light.svg'} alt="Lord Labs" width="101" height="28" /></a>
    <a className="source-link" href="https://github.com/Lord-Labs/qr-everywhere"><img src="/media/github.svg" alt="" width="17" height="17" /> الشفرة المصدرية <ArrowUpRight size={14} aria-hidden="true" /></a>
  </div></footer>;
}

function App() {
  const studio = /^\/studio(?:\/|$)/.test(location.pathname);
  const [hash, setHash] = useState(location.hash);
  const [username, setUsername] = useState(null);
  const [authError, setAuthError] = useState('');
  const signIn = useRef(null);
  const codes = studio && /^#codes(?:\/([A-Za-z0-9_-]{14}))?$/.exec(hash);
  useEffect(() => {
    const onHash = () => setHash(location.hash);
    window.addEventListener('hashchange', onHash);
    authRequest('/session').then((session) => setUsername(session.username)).catch(() => {});
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const openSignIn = () => signIn.current.showModal();
  const signedIn = (name) => {
    setUsername(name);
    if (studio) location.hash = 'codes';
    else location.href = '/studio/#codes';
  };
  async function signOut() {
    try {
      await authRequest('/sign-out', 'POST');
      setUsername(null);
      setAuthError('');
      if (studio) location.hash = 'codes';
    } catch (error) { setAuthError(error.message); }
  }
  function skip(event) {
    const target = document.getElementById('main');
    if (!target) return;
    event.preventDefault();
    target.tabIndex = -1;
    target.focus();
  }
  return <div className={studio ? 'app-shell' : 'app-shell orbital-shell'}>
    <a href="#main" onClick={skip} className="skip">انتقل إلى المحتوى</a>
    <Header studio={studio} workspace={!!codes} username={username} onSignIn={openSignIn} onSignOut={signOut} />
    {authError && <p className="wrap error" role="alert">{authError}</p>}
    <Suspense fallback={<p className="wrap page-loading" role="status">جارٍ تحميل الصفحة…</p>}>
      {studio ? codes
        ? <Dashboard key={(codes[1] || 'list') + ':' + (username || 'guest')} id={codes[1]} username={username} onSignIn={openSignIn} />
        : <main className="studio-page" id="main"><Editor /></main>
      : <Home />}
    </Suspense>
    <Footer studio={studio} />
    <SignIn ref={signIn} signedIn={signedIn} />
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
