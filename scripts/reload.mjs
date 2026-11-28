import { unwatchFile, watchFile } from 'node:fs';
import { createServer } from 'node:http';

const reloadUrl = 'http://127.0.0.1:4390';
const shellOrigins = new Set(['http://localhost:4200', 'http://127.0.0.1:4200', 'http://[::1]:4200']);

export async function watchRemoteRebuild(route, manifestPath) {
  const clients = new Set();
  const latest = new Map();
  let relay;
  let stopped = false;

  function publish(app) {
    const data = app ? JSON.stringify({ app, rebuiltAt: Date.now() }) : 'rebuild';
    const event = `event: reload\ndata: ${data}\n\n`;
    if (app) latest.set(app, event);
    for (const client of clients) client.write(event);
  }

  async function ensureRelay() {
    if (relay) return true;
    const server = createServer((request, response) => {
      const { pathname, searchParams } = new URL(request.url ?? '/', reloadUrl);
      const origin = request.headers.origin;
      if (shellOrigins.has(origin)) response.setHeader('Access-Control-Allow-Origin', origin);

      if (request.method === 'GET' && pathname === '/health') {
        return response.writeHead(200, { 'Cache-Control': 'no-store' }).end('ok');
      }
      if (request.method === 'GET' && pathname === '/events') {
        response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
        response.write(': connected\n\n');
        for (const event of latest.values()) response.write(event);
        clients.add(response);
        return response.once('close', () => clients.delete(response));
      }
      if (request.method === 'POST' && pathname === '/reload' && !origin) {
        const app = searchParams.get('app');
        if (app !== null && !/^[a-z][a-z0-9-]*$/.test(app)) return response.writeHead(400).end();
        publish(app);
        return response.writeHead(204).end();
      }
      response.writeHead(404).end();
    });

    return new Promise((resolve, reject) => {
      server.once('error', (error) => {
        if (error.code === 'EADDRINUSE') resolve(false);
        else reject(error);
      });
      server.listen(4390, '127.0.0.1', () => {
        if (stopped) {
          server.close();
          resolve(false);
          return;
        }
        relay = server;
        resolve(true);
      });
    });
  }

  async function notify() {
    if (await ensureRelay()) {
      publish(route);
    } else if (!stopped) {
      const response = await fetch(`${reloadUrl}/reload?app=${encodeURIComponent(route)}`, { method: 'POST', signal: AbortSignal.timeout(1000) });
      // Older launchers accept only the unscoped reload endpoint.
      if (response.status === 404) {
        await fetch(`${reloadUrl}/reload`, { method: 'POST', signal: AbortSignal.timeout(1000) });
      }
    }
  }

  function onManifestChange(current, previous) {
    if (current.size === 0 || current.mtimeMs === previous.mtimeMs) return;
    void notify().catch((error) => console.warn(`無法通知 Shell 更新 ${route}：${error.message}`));
  }

  await ensureRelay();
  // Native Federation writes the manifest after it publishes the new bundles.
  watchFile(manifestPath, { interval: 300 }, onManifestChange);

  return () => {
    stopped = true;
    unwatchFile(manifestPath, onManifestChange);
    for (const client of clients) client.end();
    relay?.close();
  };
}
