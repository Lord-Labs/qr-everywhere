import { dailyScans, destination, detectFile, InputError, maxFileBytes, vcard } from './model.mjs';
import { auth, getOwner } from './auth.mjs';

const noCache = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const json = (value, status = 200) => Response.json(value, { status, headers: noCache });
const failure = (message, status) => json({ error: message }, status);
const scanId = '[A-Za-z0-9_-]{14}';
const scanPath = new RegExp('^/q/(' + scanId + ')(?:/(file|contact\\.vcf))?/?$');
const codePath = new RegExp('^/api/codes/(' + scanId + ')/?$');
const chunkBytes = 512 * 1024;

function createId() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function readForm(request) {
  const type = request.headers.get('Content-Type') ?? '';
  if (!type.startsWith('multipart/form-data;')) throw new InputError('Use the editor to submit your QR code.');
  const max = maxFileBytes + 32 * 1024;
  if (Number(request.headers.get('Content-Length')) > max || !request.body) throw new InputError('Upload a file up to 8 MB.');
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel().catch(() => {});
      throw new InputError('Upload a file up to 8 MB.');
    }
    chunks.push(value);
  }
  try {
    return await new Response(new Blob(chunks), { headers: { 'Content-Type': type } }).formData();
  } catch {
    throw new InputError('The submitted form could not be read. Try again.');
  }
}

async function parseRecord(request, previous) {
  const form = await readForm(request);
  const title = String(form.get('title') ?? '').trim();
  if (!title || title.length > 80 || /[\u0000-\u001f\u007f]/u.test(title)) throw new InputError('Enter a code name up to 80 characters.');
  const kind = form.get('kind');
  let data;
  let values = Object.fromEntries(form);
  if (kind === 'file') {
    const file = form.get('file');
    if (typeof file?.arrayBuffer === 'function' && file.size > 0) {
      if (file.size > maxFileBytes) throw new InputError('Upload a file up to 8 MB.');
      data = new Uint8Array(await file.arrayBuffer());
      values = { filename: file.name, mime: detectFile(data) };
    } else if (previous?.kind === 'file') {
      values = JSON.parse(previous.payload);
    } else {
      throw new InputError('Choose a file to share.');
    }
  }
  return { title, kind, data, payload: destination(kind, values) };
}

const owned = (db, id, owner) => db.prepare('SELECT * FROM codes WHERE id = ? AND owner = ?').bind(id, owner).first();

async function details(db, row) {
  const { id, title, kind, payload, created_at, updated_at } = row;
  const [total, days] = await db.batch([
    db.prepare('SELECT COALESCE(SUM(count), 0) AS total FROM scans WHERE code_id = ?').bind(id),
    db.prepare('SELECT day, count FROM scans WHERE code_id = ? ORDER BY day DESC LIMIT 7').bind(id),
  ]);
  return { id, title, kind, payload: JSON.parse(payload), createdAt: created_at, updatedAt: updated_at,
    scanCount: total.results[0].total, days: dailyScans(days.results) };
}

async function save(db, request, owner, previous) {
  const { title, kind, data, payload } = await parseRecord(request, previous);
  const id = previous?.id ?? createId();
  const now = new Date().toISOString();
  const keepFile = previous && kind === 'file' && !data;
  const update = keepFile
    ? db.prepare("UPDATE codes SET title = ?, updated_at = ? WHERE id = ? AND owner = ? AND kind = 'file'").bind(title, now, id, owner)
    : previous && db.prepare('UPDATE codes SET title = ?, kind = ?, payload = ?, updated_at = ? WHERE id = ? AND owner = ?')
      .bind(title, kind, JSON.stringify(payload), now, id, owner);
  const statements = previous
    ? [update]
    : [db.prepare('INSERT INTO codes (id,owner,title,kind,payload,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM codes WHERE owner = ?) < 100')
      .bind(id, owner, title, kind, JSON.stringify(payload), now, now, owner)];
  if (previous && !keepFile) {
    statements.push(db.prepare('DELETE FROM file_chunks WHERE code_id = ?').bind(id));
  }
  if (data) {
    for (let position = 0, start = 0; start < data.length; start += chunkBytes, position++) {
      statements.push(db.prepare('INSERT INTO file_chunks (code_id,position,data) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM codes WHERE id = ? AND owner = ?)')
        .bind(id, position, data.slice(start, start + chunkBytes).buffer, id, owner));
    }
  }
  const results = await db.batch(statements);
  if (!results[0].meta.changes) return failure(previous ? 'This code changed. Refresh and try again.' : 'Your workspace holds up to 100 codes.', 409);
  return json({ id, title, kind }, previous ? 200 : 201);
}

async function manage(request, env, url) {
  const owner = await getOwner(request, env.DB);
  if (!owner && request.method === 'GET' && url.pathname === '/api/codes') return json({ codes: [] });
  if (!owner) return failure('Open or restore a workspace first.', 401);
  const method = request.method;
  const db = env.DB;
  if (method !== 'GET') {
    if (request.headers.get('Origin') !== url.origin) return failure('Open this action from QR Everywhere.', 403);
    if (env.WRITE_LIMIT) {
      const rate = await env.WRITE_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || owner });
      if (!rate.success) return failure('Too many changes. Try again in a minute.', 429);
    }
  }
  if (url.pathname === '/api/codes') {
    if (method === 'POST') return save(db, request, owner);
    if (method === 'GET') {
      const { results } = await db.prepare(
        'SELECT c.id,c.title,c.kind,c.updated_at AS updatedAt,(SELECT COALESCE(SUM(s.count),0) FROM scans s WHERE s.code_id=c.id) AS scanCount FROM codes c WHERE c.owner=? ORDER BY c.updated_at DESC LIMIT 1000',
      ).bind(owner).all();
      return json({ codes: results });
    }
    return failure('Method not allowed.', 405);
  }
  const id = codePath.exec(url.pathname)?.[1];
  if (!id) return failure('Page not found.', 404);
  const row = await owned(db, id, owner);
  if (!row) return failure('Code not found in this workspace.', 404);
  if (method === 'GET') return json(await details(db, row));
  if (method === 'PUT') return save(db, request, owner, row);
  if (method === 'DELETE') {
    await db.prepare('DELETE FROM codes WHERE id = ? AND owner = ?').bind(id, owner).run();
    return new Response(null, { status: 204, headers: noCache });
  }
  return failure('Method not allowed.', 405);
}

function safe(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function landing(title, label, sub, href, button, status = 200) {
  const body = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' + safe(title) + ' · QR Everywhere</title><link rel="stylesheet" href="/scan.css"><main><header><a href="/" dir="ltr"><img src="/icon.png" width="31" height="31" alt="">QR Everywhere</a></header><article><p class="label">' + safe(label) + '</p><h1 dir="auto">' + safe(title) + '</h1>' + (sub ? '<p dir="auto">' + safe(sub) + '</p>' : '') + '<a class="button" href="' + safe(href) + '">' + safe(button) + '</a></article><footer><a href="https://lordlabs.tech/" aria-label="مشروع من Lord Labs"><picture><source media="(prefers-color-scheme: dark)" srcset="/media/lord-labs-light.svg"><img src="/media/lord-labs.svg" width="101" height="28" alt="Lord Labs"></picture></a></footer></main></html>';
  return new Response(body, { status, headers: { ...noCache, 'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'" } });
}

async function scan(request, db, id, action) {
  const head = request.method === 'HEAD';
  if (!head && request.method !== 'GET') return failure('Method not allowed.', 405);
  const row = await db.prepare('SELECT id,title,kind,payload FROM codes WHERE id=?').bind(id).first();
  if (!row) return landing('هذا الرمز غير متاح', 'QR Everywhere', 'ربما أزال صاحب الرمز هذه الوجهة.', '/', 'أنشئ رمز QR', 404);
  const info = JSON.parse(row.payload);
  const path = '/q/' + id;
  if (action === 'file' && row.kind === 'file') {
    const { results } = await db.prepare('SELECT data FROM file_chunks WHERE code_id = ? ORDER BY position').bind(id).all();
    if (!results.length) return failure('الملف غير متاح.', 404);
    const parts = results.map(({ data }) => new Uint8Array(data));
    const filename = encodeURIComponent(info.filename).replace(/[!'()*]/g, (char) => '%' + char.charCodeAt(0).toString(16));
    return new Response(head ? null : new Blob(parts), { headers: { ...noCache, 'Content-Type': info.mime,
      'Content-Length': String(parts.reduce((size, part) => size + part.length, 0)),
      'Content-Disposition': "attachment; filename*=UTF-8''" + filename, 'Content-Security-Policy': "sandbox; default-src 'none'" } });
  }
  if (action === 'contact.vcf' && row.kind === 'contact') return new Response(head ? null : vcard(info), {
    headers: { ...noCache, 'Content-Type': 'text/vcard; charset=utf-8', 'Content-Disposition': 'attachment; filename="contact.vcf"' },
  });
  if (action) return failure('تغيّرت الوجهة. افتح رابط المسح من جديد.', 404);
  if (!head && request.headers.get('Sec-Purpose') !== 'prefetch' && request.headers.get('Purpose') !== 'prefetch') {
    const day = new Date().toISOString().slice(0, 10);
    try {
      await db.prepare('INSERT INTO scans(code_id,day,count) VALUES(?,?,1) ON CONFLICT(code_id,day) DO UPDATE SET count=count+1')
        .bind(id, day).run();
    } catch (error) { console.error('Failed to record scan', error.message); }
  }
  if (row.kind === 'link') return new Response(null, { status: 302, headers: { ...noCache, Location: info.url } });
  if (row.kind === 'file') return landing(row.title, 'ملف مشترك', info.filename, path + '/file', 'نزّل الملف');
  return landing(info.name, 'بطاقة جهة اتصال', info.organization, path + '/contact.vcf', 'احفظ جهة الاتصال');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/auth/')) return await auth(request, env, url);
      if (url.pathname.startsWith('/api/')) return await manage(request, env, url);
      if (url.pathname.startsWith('/q/')) {
        const parts = scanPath.exec(url.pathname);
        if (!parts) return landing('هذا الرمز غير متاح', 'QR Everywhere', '', '/', 'أنشئ رمز QR', 404);
        const response = await scan(request, env.DB, parts[1], parts[2]);
        return request.method === 'HEAD' ? new Response(null, { status: response.status, headers: response.headers }) : response;
      }
      return await env.ASSETS.fetch(request);
    } catch (error) {
      if (error instanceof InputError) return failure(error.message, 400);
      console.error('QR request failed', error.message);
      return failure('Something went wrong. Please try again.', 500);
    }
  },
};
