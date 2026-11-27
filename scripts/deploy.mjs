import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { build } from 'esbuild';

const worker = 'qr-everywhere';
const bindingTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

async function assets(dir = 'dist', prefix = '') {
  const result = {};
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    const path = prefix + '/' + entry.name;
    if (entry.isDirectory()) Object.assign(result, await assets(file, path));
    if (entry.isFile()) {
      const bytes = await readFile(file);
      const extension = extname(file);
      const hash = createHash('sha256').update(bytes.toString('base64') + extension.slice(1)).digest('hex').slice(0, 32);
      result[path] = { file, hash, size: bytes.length, type: bindingTypes[extension] || 'text/plain; charset=utf-8' };
    }
  }
  return result;
}

async function cloudflare(path, method, token, body) {
  const response = await fetch('https://api.cloudflare.com/client/v4' + path, {
    method, headers: { Authorization: 'Bearer ' + token, ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }) },
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(method + ' ' + path.split('?')[0] + ' failed (' + response.status + '): ' + (result.errors ?? []).map(({ code, message }) => code + ' ' + message).join('; '));
  return result.result;
}

function getManifest(entries) {
  return Object.fromEntries(Object.entries(entries).map(([path, { hash, size }]) => [path, { hash, size }]));
}

async function upload(account, entries, { jwt, buckets }) {
  if (!buckets.length) return jwt;
  const byHash = new Map(Object.values(entries).map((entry) => [entry.hash, entry]));
  let completion;
  for (const bucket of buckets) {
    const form = new FormData();
    for (const hash of bucket) {
      const { file, type } = byHash.get(hash);
      form.set(hash, new Blob([(await readFile(file)).toString('base64')], { type }), hash);
    }
    const result = await cloudflare('/accounts/' + account + '/workers/assets/upload?base64=true', 'POST', jwt, form);
    if (result.jwt) completion = result.jwt;
  }
  if (!completion) throw new Error('Cloudflare did not complete the static asset upload.');
  return completion;
}

export function workerMetadata(database, jwt) {
  return {
    main_module: 'index.mjs',
    compatibility_date: '2026-11-27',
    compatibility_flags: ['nodejs_compat'],
    keep_bindings: ['secret_text'],
    observability: { enabled: true, traces: { enabled: true, head_sampling_rate: 0.05 } },
    assets: { jwt, config: { html_handling: 'auto-trailing-slash', not_found_handling: 'none' } },
    bindings: [
      { name: 'DB', type: 'd1', id: database },
      { name: 'ASSETS', type: 'assets' },
      { name: 'WRITE_LIMIT', type: 'ratelimit', namespace_id: '1127', simple: { limit: 40, period: 60 } },
    ],
  };
}

async function bundleWorker() {
  const bundle = await build({ entryPoints: ['worker/index.mjs'], platform: 'node', format: 'esm', bundle: true, minify: true, write: false });
  return bundle.outputFiles[0].text;
}

async function main() {
  if (process.argv[2] === 'worker-source') { console.log(await bundleWorker()); return; }
  const entries = await assets();
  if (process.argv[2] === 'manifest') { console.log(JSON.stringify(getManifest(entries))); return; }
  if (process.argv[2] === 'upload-session') {
    let input = '';
    for await (const chunk of process.stdin) { input += chunk; if (input.includes('\n')) break; }
    const { account, session } = JSON.parse(input.trim());
    console.log(JSON.stringify({ jwt: await upload(account, entries, session) }));
    return;
  }
  const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, QR_DATABASE_ID: database } = process.env;
  if (!token || !account || !database) throw new Error('Set CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and QR_DATABASE_ID.');
  const root = '/accounts/' + account;
  const path = root + '/workers/scripts/' + worker;
  for (const migration of (await readdir('migrations')).filter((name) => name.endsWith('.sql')).sort()) {
    const sql = await readFile(join('migrations', migration), 'utf8');
    await cloudflare(root + '/d1/database/' + database + '/query', 'POST', token, { sql });
  }
  const session = await cloudflare(path + '/assets-upload-session', 'POST', token, { manifest: getManifest(entries) });
  const jwt = await upload(account, entries, session);
  const form = new FormData();
  form.set('metadata', JSON.stringify(workerMetadata(database, jwt)));
  form.set('index.mjs', new Blob([await bundleWorker()], { type: 'application/javascript+module' }), 'index.mjs');
  await cloudflare(path, 'PUT', token, form);
  console.log('Deployed Worker ' + worker + '.');
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/scripts/deploy.mjs')) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
