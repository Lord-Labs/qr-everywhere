import test from 'node:test';
import assert from 'node:assert/strict';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import worker from '../worker/index.mjs';
import { openLocalDatabase } from '../scripts/local-db.mjs';

const origin = 'https://qr.lordlabs.tech';
const key = 'b'.repeat(64);
const cookie = (response, name) => response.headers.getSetCookie().find(value => value.startsWith(name + '='))?.split(';')[0];

test('Google login verifies identity, moves guest codes and reopens the same account', async (t) => {
  const DB = openLocalDatabase();
  t.after(() => DB.close());
  const env = { DB, GOOGLE_CLIENT_ID: 'qr-test-client', GOOGLE_CLIENT_SECRET: 'test-secret' };
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'qr-test', alg: 'RS256' };
  const flow = {};
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname === 'www.googleapis.com') return Response.json({ keys: [jwk] });
    assert.equal(url.href, 'https://oauth2.googleapis.com/token');
    const body = new URLSearchParams(options.body);
    assert.equal(body.get('code_verifier').length, 64);
    assert.equal(body.get('redirect_uri'), origin + '/api/auth/google/callback');
    const id_token = await new SignJWT({ nonce: flow.nonce, name: 'Test Account' })
      .setProtectedHeader({ alg: 'RS256', kid: 'qr-test' }).setSubject('provider-id-1')
      .setIssuer('https://accounts.google.com').setAudience('qr-test-client').setIssuedAt().setExpirationTime('5m').sign(privateKey);
    return Response.json({ id_token });
  });
  const send = (path, method = 'GET', headers = {}, body) =>
    worker.fetch(new Request(origin + path, { method, headers: { Origin: origin, ...headers }, body }), env);
  const form = new FormData();
  for (const [name, value] of Object.entries({ title: 'Menu', kind: 'link', url: 'https://example.org/' })) form.set(name, value);
  const code = await send('/api/codes', 'POST', { 'X-Workspace-Key': key }, form);
  const { id } = await code.json();
  assert.ok(id);

  async function login(extra = {}) {
    const start = await send('/api/auth/google/start', 'POST', extra);
    assert.equal(start.status, 200);
    const redirect = new URL((await start.json()).url);
    assert.equal(redirect.origin, 'https://accounts.google.com');
    assert.equal(redirect.searchParams.get('code_challenge_method'), 'S256');
    const challenge = cookie(start, 'qr_google');
    assert.ok(challenge);
    assert.match(start.headers.get('Set-Cookie'), /SameSite=Lax/);
    flow.nonce = redirect.searchParams.get('nonce');
    const callback = '/api/auth/google/callback?code=test&state=' + redirect.searchParams.get('state');
    const complete = await send(callback, 'GET', { Cookie: challenge });
    assert.equal(complete.headers.get('Location'), '/studio/?notice=google-ok#codes');
    assert.match(complete.headers.get('Set-Cookie'), /SameSite=Strict/);
    const replay = await send(callback, 'GET', { Cookie: challenge });
    assert.match(replay.headers.get('Location'), /google-error/);
    return cookie(complete, 'qr_session');
  }

  const first = await login({ 'X-Workspace-Key': key });
  assert.match(first, /^qr_session=/);
  assert.equal((await send('/api/codes/' + id, 'GET', { Cookie: first })).status, 200);
  assert.equal((await send('/api/codes/' + id, 'GET', { 'X-Workspace-Key': key })).status, 404);
  assert.equal((await send('/api/auth/session', 'GET', { Cookie: first }).then(r => r.json())).username, 'Test Account');
  const second = await login();
  assert.equal((await send('/api/codes/' + id, 'GET', { Cookie: second })).status, 200);
});

test('Google login is unavailable until configured', async () => {
  const DB = openLocalDatabase();
  try {
    const status = await worker.fetch(new Request(origin + '/api/auth/providers'), { DB });
    assert.deepEqual(await status.json(), { google: false });
    const start = await worker.fetch(new Request(origin + '/api/auth/google/start', { method: 'POST', headers: { Origin: origin } }), { DB });
    assert.equal(start.status, 503);
  } finally { DB.close(); }
});
