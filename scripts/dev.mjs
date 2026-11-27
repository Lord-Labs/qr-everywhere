import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { createServer as createViteServer } from 'vite';
import worker from '../worker/index.mjs';
import { openLocalDatabase } from './local-db.mjs';

mkdirSync('.data', { recursive: true });
const DB = openLocalDatabase('.data/qr-everywhere.sqlite');
const api = createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method;
    const request = new Request('http://' + incoming.headers.host + incoming.url, {
      method, headers: incoming.headers,
      ...(['GET', 'HEAD'].includes(method) ? {} : { body: Readable.toWeb(incoming), duplex: 'half' }),
    });
    const response = await worker.fetch(request, { DB });
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch { outgoing.writeHead(500).end(); }
});
api.listen(4174, '127.0.0.1');
const frontend = await createViteServer();
await frontend.listen();
frontend.printUrls();
