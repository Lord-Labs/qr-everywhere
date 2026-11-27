import { createRemoteJWKSet, jwtVerify } from 'jose';

const encoder = new TextEncoder();
const callback = '/api/auth/google/callback';
const flowAge = 300;
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export function googleEnabled(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function random() {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

function hex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

export function googleCookie(value, url) {
  return 'qr_google=' + value + '; Path=' + callback + '; HttpOnly; SameSite=Lax; Max-Age=' +
    (value ? flowAge : 0) + (url.protocol === 'https:' ? '; Secure' : '');
}

export async function startGoogle(env, url, guest, sessionHash) {
  const state = random();
  const verifier = random();
  const nonce = random();
  const challenge = btoa(String.fromCharCode(...await digest(verifier))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  const { DB } = env;
  await DB.batch([
    DB.prepare('DELETE FROM google_flows WHERE expires<=?').bind(Date.now()),
    DB.prepare('INSERT INTO google_flows(state_hash,verifier,nonce,guest_owner,session_hash,expires) VALUES(?,?,?,?,?,?)')
      .bind(hex(await digest(state)), verifier, nonce, guest, sessionHash, Date.now() + flowAge * 1000),
  ]);
  const authorize = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authorize.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: url.origin + callback, response_type: 'code',
    scope: 'openid profile', state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account',
  });
  return { url: authorize.href, state };
}

export async function finishGoogle(request, env, url) {
  const state = url.searchParams.get('state');
  const marker = request.headers.get('Cookie')?.match(/(?:^|;\s*)qr_google=([\da-f]{64})(?:;|$)/)?.[1];
  const code = url.searchParams.get('code');
  if (!state || !marker || state !== marker || !code || code.length > 2048) throw new Error('Invalid Google response');
  const { DB } = env;
  const flow = await DB.prepare('DELETE FROM google_flows WHERE state_hash=? AND expires>? RETURNING *')
    .bind(hex(await digest(state)), Date.now()).first();
  if (!flow) throw new Error('Expired Google sign-in');

  const exchanged = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code', code, redirect_uri: url.origin + callback, code_verifier: flow.verifier,
      client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!exchanged.ok) throw new Error('Google code exchange failed');
  const { id_token } = await exchanged.json();
  const { payload } = await jwtVerify(id_token, googleKeys, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'], audience: env.GOOGLE_CLIENT_ID,
    algorithms: ['RS256'], requiredClaims: ['sub', 'exp', 'iat', 'nonce'],
  });
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 255 || payload.nonce !== flow.nonce ||
      (payload.azp !== undefined && payload.azp !== env.GOOGLE_CLIENT_ID)) throw new Error('Invalid Google identity');

  const displayName = typeof payload.name === 'string' ? payload.name.trim().slice(0, 120) || 'Google' : 'Google';
  const subject = payload.sub;
  if (flow.session_hash) {
    const active = await DB.prepare('SELECT account_id FROM sessions WHERE token=? AND expires>?')
      .bind(flow.session_hash, Date.now()).first();
    if (!active) throw new Error('The linking session ended');
    await DB.prepare('INSERT INTO google_identities(subject,account_id,display_name) VALUES(?,?,?) ON CONFLICT DO NOTHING')
      .bind(subject, active.account_id, displayName).run();
    const linked = await DB.prepare('SELECT account_id FROM google_identities WHERE subject=?').bind(subject).first();
    if (linked?.account_id !== active.account_id) throw new Error('Google identity is already linked');
    return { id: active.account_id, guest: null };
  }

  const id = 'g:' + hex(await digest(subject));
  await DB.batch([
    DB.prepare("INSERT INTO accounts(id,username,credential,created_at) SELECT ?,?,'null',? WHERE NOT EXISTS (SELECT 1 FROM google_identities WHERE subject=?) ON CONFLICT(id) DO NOTHING")
      .bind(id, id, Date.now(), subject),
    DB.prepare('INSERT INTO google_identities(subject,account_id,display_name) SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM accounts WHERE id=?) ON CONFLICT DO NOTHING')
      .bind(subject, id, displayName, id),
  ]);
  const account = await DB.prepare('SELECT account_id FROM google_identities WHERE subject=?').bind(subject).first();
  if (!account) throw new Error('Could not open Google account');
  return { id: account.account_id, guest: flow.guest_owner };
}
