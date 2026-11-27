import { defineConfig } from 'vite';

const worker = 'http://127.0.0.1:4174';
const proxy = {
  target: worker,
  configure: (server) => server.on('proxyReq', (request, incoming) => {
    request.setHeader('X-QR-Local-Host', incoming.headers.host);
    if (incoming.headers.origin) request.setHeader('Origin', incoming.headers.origin);
  }),
};

export default defineConfig({
  build: { rolldownOptions: { input: ['index.html', 'studio/index.html', 'privacy/index.html'] } },
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    proxy: { '/api': proxy, '/q': proxy },
  },
});
