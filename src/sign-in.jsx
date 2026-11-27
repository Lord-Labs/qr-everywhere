import React, { forwardRef, useState } from 'react';
import { Fingerprint, X } from 'lucide-react';
import 'webauthn-polyfills';
import { authRequest, clearWorkspace, getWorkspace } from './api.js';

export const SignIn = forwardRef(function SignIn({ signedIn }, dialog) {
  const [mode, setMode] = useState('sign-in');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [username, setUsername] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (!window.PublicKeyCredential) throw new Error('متصفحك لا يدعم مفاتيح المرور. يمكنك استخدام الاستوديو كضيف.');
      const optionsJSON = await authRequest('/' + mode + '/options', 'POST', { username });
      const credential = mode === 'register'
        ? await navigator.credentials.create({ publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(optionsJSON) })
        : await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(optionsJSON) });
      if (!credential) throw new Error('لم يُحدَّد مفتاح مرور.');
      const account = await authRequest('/' + mode + '/verify', 'POST', credential.toJSON());
      clearWorkspace();
      dialog.current.close();
      signedIn(account.username);
    } catch (issue) {
      setError(issue.name === 'NotAllowedError' ? 'أُلغي طلب مفتاح المرور أو انتهت مهلته. أعد المحاولة.' : issue.message);
    } finally { setBusy(false); }
  }

  return <dialog ref={dialog} className="auth-dialog" aria-labelledby="sign-in-title" onClose={() => setError('')}>
    <div className="auth-top"><span className="feature-icon"><Fingerprint size={23} /></span>
      <button type="button" className="icon-button" aria-label="إغلاق تسجيل الدخول" onClick={() => dialog.current.close()}><X size={19} /></button></div>
    <h2 id="sign-in-title">{mode === 'sign-in' ? 'تسجيل الدخول' : 'إنشاء حساب'}</h2>
    <p>{mode === 'sign-in' ? 'استخدم مفتاح المرور المحفوظ لفتح رموزك على هذا الجهاز.' : 'اختر اسم مستخدم. سينشئ جهازك مفتاح مرور لتسجيل الدخول.'}</p>
    {getWorkspace() && <p className="auth-note">ستنتقل رموز الضيف من هذا المتصفح إلى الحساب.</p>}
    <form method="post" onSubmit={submit}>
      <label className="field" htmlFor="account-user"><span>اسم المستخدم</span>
        <input id="account-user" dir="ltr" name="username" type="text" autoComplete="username webauthn" value={username}
          required minLength={3} maxLength={30} pattern={'[A-Za-z0-9][A-Za-z0-9_\\-]{2,29}'} autoCapitalize="none" spellCheck={false} onChange={(event) => { setUsername(event.target.value); setError(''); }} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary wide" type="submit" disabled={busy}><Fingerprint size={18} />
        {busy ? 'بانتظار مفتاح المرور…' : mode === 'sign-in' ? 'الدخول بمفتاح مرور' : 'إنشاء حساب بمفتاح مرور'}
      </button>
    </form>
    <button type="button" className="text-button auth-switch" disabled={busy} onClick={() => { setMode(mode === 'sign-in' ? 'register' : 'sign-in'); setError(''); }}>
      {mode === 'sign-in' ? 'إنشاء حساب' : 'لديك حساب؟ سجّل الدخول'}
    </button>
  </dialog>;
});
