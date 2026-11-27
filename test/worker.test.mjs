import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';
import { openLocalDatabase } from '../scripts/local-db.mjs';

const origin = 'https://qr.lordlabs.tech';
const a = 'a'.repeat(64);
const b = 'b'.repeat(64);

const form = (fields) => {
  const result = new FormData();
  for (const [key, value] of Object.entries(fields)) result.set(key, value);
  return result;
};

test('publishes, scans, edits across types, protects ownership, and deletes', async () => {
  const DB = openLocalDatabase();
  const send = (path, method = 'GET', key, fields, source = origin) => worker.fetch(new Request(origin + path, {
    method, headers: { ...(key ? { 'X-Workspace-Key': key } : {}), Origin: source }, body: fields && form(fields),
  }), { DB });
  try {
    const create = await send('/api/codes', 'POST', a, { title: 'Menu', kind: 'link', url: 'https://example.com/first' });
    assert.equal(create.status, 201);
    const { id } = await create.json();
    const scan = '/q/' + id;
    const code = '/api/codes/' + id;
    assert.equal((await send(code, 'GET', b)).status, 404);
    assert.equal((await send(code, 'DELETE', a, undefined, 'https://example.org')).status, 403);
    assert.equal((await send(scan)).headers.get('Location'), 'https://example.com/first');
    assert.equal((await send(scan, 'HEAD')).status, 302);
    assert.equal((await (await send(code, 'GET', a)).json()).scanCount, 1);

    const bytes = new Uint8Array(900_000);
    bytes.set(new TextEncoder().encode('%PDF-1.4\n'));
    const file = new File([bytes], 'Menu.pdf', { type: 'application/pdf' });
    assert.equal((await send(code, 'PUT', a, { title: 'Menu PDF', kind: 'file', file })).status, 200);
    assert.match(await (await send(scan)).text(), /Menu\.pdf/);
    const download = await send(scan + '/file');
    assert.equal(download.headers.get('Content-Type'), 'application/pdf');
    assert.deepEqual(new Uint8Array(await download.arrayBuffer()), bytes);
    assert.equal((await send(code, 'PUT', a, { title: 'Same PDF', kind: 'file' })).status, 200);

    assert.equal((await send(code, 'PUT', a, { title: 'Contact', kind: 'contact', name: 'Lina', email: 'lina@example.com' })).status, 200);
    assert.equal((await send(scan + '/file')).status, 404);
    assert.match(await (await send(scan)).text(), /احفظ جهة الاتصال/);
    assert.match(await (await send(scan + '/contact.vcf')).text(), /FN:Lina\r\n/);
    const stats = await (await send(code, 'GET', a)).json();
    assert.equal(stats.scanCount, 3);
    assert.equal(stats.days.at(-1).count, 3);

    assert.equal((await send(code, 'DELETE', a)).status, 204);
    assert.equal((await send(scan)).status, 404);
    assert.deepEqual((await (await send('/api/codes', 'GET', a)).json()).codes, []);
  } finally { DB.close(); }
});
