import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { finishGoogle, googleCookie, googleEnabled, startGoogle } from './google.mjs';

const encoder = new TextEncoder();
const authAge = 30 * 24 * 60 * 60;
const challengeAge = 300;
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const sessionCookie = 'qr_session';
const challengeCookie = 'qr_challenge';

function random() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function digest(value) {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function readCookie(request, name) {
  const value = request.headers.get('Cookie')?.match(new RegExp('(?:^|;\\s*)' + name + '=([\\da-f]{64})(?:;|$)'))?.[1];
  return value ?? '';
}

function cookie(name, value, age, url) {
  return name + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + age + (url.protocol === 'https:' ? '; Secure' : '');
}

function reply(body, status = 200, cookies = []) {
  const result = new Headers(headers);
  for (const value of cookies) result.append('Set-Cookie', value);
  return Response.json(body, { status, headers: result });
}

export async function guestOwner(request) {
  const key = request.headers.get('X-Workspace-Key') ?? '';
  return /^[\da-f]{64}$/.test(key) ? digest(key) : null;
}

export async function accountSession(request, db) {
  const token = readCookie(request, sessionCookie);
  if (!token) return null;
  return db.prepare('SELECT a.id, COALESCE(g.display_name,a.username) AS username FROM sessions s JOIN accounts a ON a.id=s.account_id LEFT JOIN google_identities g ON g.account_id=a.id WHERE s.token=? AND s.expires>?')
    .bind(await digest(token), Date.now()).first();
}

const accountOwner = (account) => 'account:' + account.id;

export async function getOwner(request, db) {
  const session = await accountSession(request, db);
  return session ? accountOwner(session) : guestOwner(request);
}

async function boundedJson(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json') || !request.body) return {};
  const reader = request.body.getReader();
  let length = 0;
  let input = '';
  const decoder = new TextDecoder();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 64 * 1024) { await reader.cancel(); throw new Error('Request too large.'); }
    input += decoder.decode(value, { stream: true });
  }
  return JSON.parse(input + decoder.decode());
}

async function issue(request, env, url, purpose) {
  const body = await boundedJson(request);
  const username = String(body.username ?? '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{2,29}$/.test(username)) return reply({ error: 'Use 3–30 letters, numbers, hyphens, or underscores.' }, 400);
  const db = env.DB;
  const account = await db.prepare('SELECT id, credential FROM accounts WHERE username=?').bind(username).first();
  if (purpose === 'register' && account) return reply({ error: 'That username is already taken.' }, 409);
  const id = account?.id ?? crypto.randomUUID();
  let options;
  if (purpose === 'register') {
    options = await generateRegistrationOptions({
      rpName: 'QR Everywhere', rpID: url.hostname, userName: username, userID: encoder.encode(id),
      attestationType: 'none', authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    });
  } else {
    // Let the passkey prompt handle unknown usernames without revealing credentials.
    const saved = account && JSON.parse(account.credential);
    options = await generateAuthenticationOptions({ rpID: url.hostname, userVerification: 'required',
      allowCredentials: [saved ? { id: saved.id, transports: saved.transports } : { id: random() }] });
  }
  const token = random();
  await db.batch([
    db.prepare('DELETE FROM challenges WHERE expires<=?').bind(Date.now()),
    db.prepare('INSERT INTO challenges(token,purpose,username,user_id,value,expires) VALUES(?,?,?,?,?,?)')
      .bind(await digest(token), purpose, username, id, options.challenge, Date.now() + challengeAge * 1000),
  ]);
  return reply(options, 200, [cookie(challengeCookie, token, challengeAge, url)]);
}

async function finish(request, env, url, purpose) {
  const token = readCookie(request, challengeCookie);
  const clear = cookie(challengeCookie, '', 0, url);
  const fail = (error, status = 400) => reply({ error }, status, [clear]);
  if (!token) return fail('Start the passkey prompt again.');
  const db = env.DB;
  const entry = await db.prepare('DELETE FROM challenges WHERE token=? AND purpose=? AND expires>? RETURNING *')
    .bind(await digest(token), purpose, Date.now()).first();
  if (!entry) return fail('This passkey prompt expired. Try again.');
  const body = await boundedJson(request);
  const expected = { expectedChallenge: entry.value, expectedOrigin: url.origin, expectedRPID: url.hostname, requireUserVerification: true };
  const account = { id: entry.user_id, username: entry.username };
  const edits = [];
  try {
    if (purpose === 'register') {
      const { verified, registrationInfo } = await verifyRegistrationResponse({ response: body, ...expected });
      if (!verified || !registrationInfo) return fail('Could not verify the new passkey.');
      const credential = registrationInfo.credential;
      const saved = { id: credential.id, publicKey: [...credential.publicKey], counter: credential.counter, transports: credential.transports };
      const result = await db.prepare('INSERT INTO accounts(id,username,credential,created_at) VALUES(?,?,?,?) ON CONFLICT(username) DO NOTHING')
        .bind(account.id, account.username, JSON.stringify(saved), Date.now()).run();
      if (!result.meta.changes) return fail('That username is already taken.', 409);
    } else {
      const recorded = await db.prepare('SELECT credential FROM accounts WHERE id=?').bind(account.id).first();
      if (!recorded) return fail('Could not sign in with that passkey.');
      const saved = JSON.parse(recorded.credential);
      const credential = { ...saved, publicKey: Uint8Array.from(saved.publicKey) };
      const { verified, authenticationInfo } = await verifyAuthenticationResponse({ response: body, credential, ...expected });
      if (!verified) return fail('Could not sign in with that passkey.');
      if (authenticationInfo.newCounter > saved.counter) {
        edits.push(db.prepare("UPDATE accounts SET credential=json_set(credential, '$.counter', ?) WHERE id=? AND json_extract(credential, '$.counter')<?")
          .bind(authenticationInfo.newCounter, account.id, authenticationInfo.newCounter));
      }
    }
  } catch {
    return fail('Could not verify this passkey. Try again.');
  }
  const session = await openSession(db, url, account.id, await guestOwner(request), edits);
  return reply({ username: account.username }, 200, [clear, session]);
}

async function openSession(db, url, id, guest, edits = []) {
  if (guest) edits.push(db.prepare('UPDATE codes SET owner=? WHERE owner=?').bind(accountOwner({ id }), guest));
  const session = random();
  edits.push(db.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()));
  edits.push(db.prepare('INSERT INTO sessions(token,account_id,expires) VALUES(?,?,?)').bind(await digest(session), id, Date.now() + authAge * 1000));
  await db.batch(edits);
  return cookie(sessionCookie, session, authAge, url);
}

async function googleCallback(request, env, url) {
  const response = new Headers({ ...headers, 'Referrer-Policy': 'no-referrer' });
  response.append('Set-Cookie', googleCookie('', url));
  try {
    if (!googleEnabled(env)) throw new Error('Google is unavailable');
    const account = await finishGoogle(request, env, url);
    response.append('Set-Cookie', await openSession(env.DB, url, account.id, account.guest));
    response.set('Location', '/studio/?notice=google-ok#codes');
  } catch {
    response.set('Location', '/studio/?notice=google-error#codes');
  }
  return new Response(null, { status: 303, headers: response });
}

export async function auth(request, env, url) {
  if (request.method === 'GET') {
    if (url.pathname === '/api/auth/providers') {
      if (!googleEnabled(env)) return reply({ google: false });
      const account = await accountSession(request, env.DB);
      const linked = account && await env.DB.prepare('SELECT subject FROM google_identities WHERE account_id=?').bind(account.id).first();
      return reply({ google: true, linked: Boolean(linked) });
    }
    if (url.pathname === '/api/auth/google/callback') return googleCallback(request, env, url);
    if (url.pathname === '/api/auth/session') {
      const account = await accountSession(request, env.DB);
      return reply({ username: account?.username ?? null });
    }
  }
  if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405);
  if (request.headers.get('Origin') !== url.origin) return reply({ error: 'Open this action from QR Everywhere.' }, 403);
  if (env.WRITE_LIMIT) {
    const rate = await env.WRITE_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'auth' });
    if (!rate.success) return reply({ error: 'Too many requests. Try again in a minute.' }, 429);
  }
  if (url.pathname === '/api/auth/sign-out') {
    const token = readCookie(request, sessionCookie);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(await digest(token)).run();
    return reply({ username: null }, 200, [cookie(sessionCookie, '', 0, url)]);
  }
  if (url.pathname === '/api/auth/google/start') {
    if (!googleEnabled(env)) return reply({ error: 'تسجيل الدخول عبر Google غير متاح حاليًا.' }, 503);
    const token = readCookie(request, sessionCookie);
    const sessionHash = token && await accountSession(request, env.DB) ? await digest(token) : null;
    const flow = await startGoogle(env, url, sessionHash ? null : await guestOwner(request), sessionHash);
    return reply({ url: flow.url }, 200, [googleCookie(flow.state, url)]);
  }
  const match = /^\/api\/auth\/(register|sign-in)\/(options|verify)$/.exec(url.pathname);
  if (!match) return reply({ error: 'Page not found.' }, 404);
  return match[2] === 'options' ? issue(request, env, url, match[1]) : finish(request, env, url, match[1]);
}
