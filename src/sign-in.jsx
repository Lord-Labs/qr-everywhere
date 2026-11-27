import React, { forwardRef, useState } from 'react';
import { Fingerprint, X } from 'lucide-react';
import { authRequest, clearWorkspace, getWorkspace } from './api.js';

export const SignIn = forwardRef(function SignIn({ signedIn, google, providerCheckFailed, linking }, dialog) {
  const [mode, setMode] = useState('choose');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [username, setUsername] = useState('');
  const showChoices = linking || mode === 'choose';
  const register = mode === 'register';

  async function googleSignIn() {
    setBusy('google');
    setError('');
    try {
      const result = await authRequest('/google/start', 'POST');
      location.assign(result.url);
    } catch (issue) {
      setError(issue.message);
      setBusy('');
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy('passkey');
    try {
      if (!window.PublicKeyCredential) throw new Error('متصفحك لا يدعم مفاتيح المرور. يمكنك استخدام الاستوديو كضيف.');
      await import('webauthn-polyfills');
      const action = register ? 'register' : 'sign-in';
      const optionsJSON = await authRequest('/' + action + '/options', 'POST', { username });
      const credential = register
        ? await navigator.credentials.create({ publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(optionsJSON) })
        : await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(optionsJSON) });
      if (!credential) throw new Error('لم يُحدَّد مفتاح مرور.');
      const account = await authRequest('/' + action + '/verify', 'POST', credential.toJSON());
      clearWorkspace();
      dialog.current.close();
      signedIn(account.username);
    } catch (issue) {
      setError(issue.name === 'NotAllowedError' ? 'أُلغي طلب مفتاح المرور أو انتهت مهلته. أعد المحاولة.' : issue.message);
    } finally { setBusy(''); }
  }

  return <dialog ref={dialog} className="auth-dialog" aria-labelledby="sign-in-title" onClose={() => { setError(''); setMode('choose'); }}>
    <div className="auth-top"><img src="/icon.png" width="44" height="44" alt="" />
      <button type="button" className="icon-button" aria-label="إغلاق تسجيل الدخول" onClick={() => dialog.current.close()}><X size={19} /></button></div>
    <h2 id="sign-in-title">{linking ? 'اربط حساب Google' : register && !showChoices ? 'إنشاء حساب' : 'تسجيل الدخول'}</h2>
    <p>{linking ? 'هتقدر تفتح نفس الرموز باستخدام حساب Google.' : 'افتح رموزك المحفوظة على أي جهاز.'}</p>
    {!linking && getWorkspace() && <p className="auth-note">لما تسجّل الدخول هنا، رموز الضيف هتنتقل إلى حسابك.</p>}
    {showChoices ? <div className="auth-options">
      {google ? <button className="button google-signin wide" type="button" onClick={googleSignIn} disabled={Boolean(busy)}>
        <img src="/media/google-g.svg" alt="" width="18" height="18" /> {busy === 'google' ? 'جارٍ فتح Google…' : linking ? 'اربط حساب Google' : 'المتابعة باستخدام Google'}
      </button> : <div className="google-availability" role="status">
        {google === null ? <p>جارٍ التحقق من تسجيل الدخول عبر Google…</p> : <>
          <p>{providerCheckFailed ? 'تعذّر التحقق من توفر تسجيل الدخول عبر Google.'
            : import.meta.env.DEV ? 'تسجيل الدخول بـ Google يحتاج إعداد OAuth في النسخة المحلية.'
            : 'تسجيل الدخول بـ Google غير متاح حاليًا.'}</p>
          {import.meta.env.DEV && <>
            <a href="https://qr.lordlabs.tech/studio/" target="_blank" rel="noreferrer">افتح الاستوديو المنشور لاستخدام Google</a>
            {getWorkspace() && <p>رموز المعاينة المحلية تفضل هنا عند فتح الموقع المنشور.</p>}
          </>}
        </>}
      </div>}
      {!linking && <button type="button" className="button secondary wide" onClick={() => { setMode('sign-in'); setError(''); }} disabled={Boolean(busy)}><Fingerprint size={18} aria-hidden="true" /> استخدم مفتاح مرور</button>}
    </div> : <form method="post" onSubmit={submit}>
      <label className="field" htmlFor="account-user"><span>اسم المستخدم</span>
        <input id="account-user" dir="ltr" name="username" type="text" autoComplete="username webauthn" value={username}
          required minLength={3} maxLength={30} pattern={'[A-Za-z0-9][A-Za-z0-9_\\-]{2,29}'} autoCapitalize="none" spellCheck={false} onChange={(event) => { setUsername(event.target.value); setError(''); }} />
      </label>
      <button className="button primary wide" type="submit" disabled={Boolean(busy)}><Fingerprint size={18} aria-hidden="true" />
        {busy === 'passkey' ? 'بانتظار مفتاح المرور…' : register ? 'أنشئ حسابًا بمفتاح مرور' : 'ادخل بمفتاح مرور'}
      </button>
      <button type="button" className="text-button auth-switch" disabled={Boolean(busy)} onClick={() => { setMode(register ? 'sign-in' : 'register'); setError(''); }}>
        {register ? 'لديك حساب؟ سجّل الدخول' : 'أنشئ حسابًا'}
      </button>
      <button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => { setMode('choose'); setError(''); }}>طرق الدخول الأخرى</button>
    </form>}
    {error && <p className="error auth-error" role="alert">{error}</p>}
  </dialog>;
});
