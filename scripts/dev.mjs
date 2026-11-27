import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { createServer as createViteServer, loadEnv } from 'vite';
import worker from '../worker/index.mjs';
import { openLocalDatabase } from './local-db.mjs';

mkdirSync('.data', { recursive: true });
const DB = openLocalDatabase('.data/qr-everywhere.sqlite');
const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = loadEnv('development', process.cwd(), 'GOOGLE_');
const api = createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method;
    const host = incoming.headers['x-qr-local-host'];
    const origin = /^(localhost|127\.0\.0\.1):4173$/.test(host) ? host : incoming.headers.host;
    const request = new Request('http://' + origin + incoming.url, {
      method, headers: incoming.headers,
      ...(['GET', 'HEAD'].includes(method) ? {} : { body: Readable.toWeb(incoming), duplex: 'half' }),
    });
    const response = await worker.fetch(request, { DB, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET });
    const headers = Object.fromEntries(response.headers);
    if (response.headers.has('Set-Cookie')) headers['set-cookie'] = response.headers.getSetCookie();
    outgoing.writeHead(response.status, headers);
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch { outgoing.writeHead(500).end(); }
});
api.listen(4174, '127.0.0.1');
const frontend = await createViteServer();
await frontend.listen();
frontend.printUrls();
