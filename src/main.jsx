import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight } from 'lucide-react';
import { SignIn } from './sign-in.jsx';
import { authRequest, clearWorkspace } from './api.js';
import './styles.css';
import './studio.css';

const Home = lazy(() => import('./home.jsx'));
const Editor = lazy(() => import('./editor.jsx').then(({ Editor }) => ({ default: Editor })));
const Dashboard = lazy(() => import('./dashboard.jsx').then(({ Dashboard }) => ({ default: Dashboard })));

function Header({ studio, workspace, username, onSignIn, onSignOut }) {
  return <header className="header"><div className="wrap nav">
    <a className="brand" href="/" aria-label="QR Everywhere — الرئيسية">
      <img src="/icon.png" alt="" width="36" height="36" /><span lang="en" dir="ltr">QR Everywhere</span>
    </a>
    {studio && <nav className="studio-links" aria-label="التنقّل داخل الاستوديو">
      <a href="/studio/" aria-current={workspace ? undefined : 'page'}>إنشاء رمز</a>
      <a href="/studio/#codes" aria-current={workspace ? 'page' : undefined}>رموزي</a>
    </nav>}
    <div className="account-actions">
      {username && <span className="account-name" dir="auto">{username}</span>}
      {username ? <button className="nav-text nav-action" onClick={onSignOut} type="button">خروج</button>
        : <button className="nav-text nav-action" onClick={onSignIn} type="button">دخول</button>}
      {!studio && <a className="nav-text site-open" href="/studio/">الاستوديو</a>}
    </div>
  </div></header>;
}

function Footer() {
  return <footer className="footer"><div className="wrap footer-body">
    <a className="brand" href="/"><img src="/icon.png" alt="" width="28" height="28" /><span lang="en" dir="ltr">QR Everywhere</span></a>
    <a className="labs" href="https://lordlabs.tech/" aria-label="مشروع من Lord Labs"><img src="/media/lord-labs.svg" alt="Lord Labs" width="101" height="28" /></a>
    <a className="source-link" href="https://github.com/Lord-Labs/qr-everywhere"><img src="/media/github.svg" alt="" width="17" height="17" /> الشفرة المصدرية <ArrowUpRight size={14} aria-hidden="true" /></a><a href="/privacy/">الخصوصية</a>
  </div></footer>;
}

function App() {
  const studio = /^\/studio(?:\/|$)/.test(location.pathname);
  const [hash, setHash] = useState(location.hash);
  const [username, setUsername] = useState(null);
  const [authError, setAuthError] = useState(() => new URLSearchParams(location.search).get('notice') === 'google-error' ? 'تعذّر إكمال الدخول عبر Google. جرّب مرة تانية.' : '');
  const [providers, setProviders] = useState({ google: null });
  const [linking, setLinking] = useState(false);
  const signIn = useRef(null);
  const codes = studio && /^#codes(?:\/([A-Za-z0-9_-]{14}))?$/.exec(hash);
  useEffect(() => {
    const onHash = () => setHash(location.hash);
    window.addEventListener('hashchange', onHash);
    const address = new URL(location.href);
    const notice = address.searchParams.get('notice');
    if (notice) {
      address.searchParams.delete('notice');
      history.replaceState(null, '', address);
    }
    authRequest('/session').then((session) => {
      if (notice === 'google-ok' && session.username) clearWorkspace();
      setUsername(session.username);
    }).catch(() => {});
    authRequest('/providers').then(setProviders).catch(() => setProviders({ google: false, checkFailed: true }));
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  function openSignIn(connectGoogle = false) {
    setLinking(connectGoogle === true);
    signIn.current.showModal();
  }
  const signedIn = (name) => {
    setUsername(name);
    if (studio) location.hash = 'codes';
    else location.href = '/studio/#codes';
  };
  async function signOut() {
    try {
      await authRequest('/sign-out', 'POST');
      setUsername(null);
      setProviders(value => ({ ...value, linked: false }));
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
  return <div className={studio ? 'app-shell studio-shell' : 'app-shell site-shell'}>
    <a href="#main" onClick={skip} className="skip">انتقل إلى المحتوى</a>
    <Header studio={studio} workspace={Boolean(codes)} username={username} onSignIn={openSignIn} onSignOut={signOut} />
    {authError && <p className="wrap error" role="alert">{authError}</p>}
    <Suspense fallback={<p className="wrap page-loading" role="status">جارٍ تحميل الصفحة…</p>}>
      {studio ? codes
          ? <Dashboard key={(codes[1] || 'list') + ':' + (username || 'guest')} id={codes[1]} username={username} onSignIn={openSignIn} canLinkGoogle={providers.google && !providers.linked} />
          : <main className="studio-page" id="main"><Editor username={username} onSignIn={openSignIn} /></main>
        : <Home />}
    </Suspense>
    <Footer />
    <SignIn ref={signIn} signedIn={signedIn} google={providers.google} providerCheckFailed={providers.checkFailed} linking={linking} />
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
