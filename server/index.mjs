import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { SteamClient, SteamError, parseProfile } from './steam.mjs';

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
function send(res, status, body) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(body)); }
async function body(req) {
  if (!(req.headers['content-type'] || '').startsWith('application/json')) throw new SteamError('Envía los datos en formato JSON.', 415);
  let text = '';
  for await (const chunk of req) { text += chunk; if (Buffer.byteLength(text) > 8192) throw new SteamError('La solicitud es demasiado grande.', 413); }
  try { const value = JSON.parse(text); if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(); return value; } catch { throw new SteamError('La solicitud no es válida.'); }
}

export function createNexusServer({ envKey = '', fetchImpl = fetch, staticDir = resolve('dist') } = {}) {
  let client = null, snapshot = null, importing = false, activeAnalyses = 0, generation = 0;
  const cache = new Map();
  return createHttpServer(async (req, res) => {
    try {
      // Loopback binding, strict Host and same-origin POST prevent remote websites using the user's key.
      if (!/^127\.0\.0\.1:\d+$/.test(req.headers.host || '')) throw new SteamError('Abre NEXUS desde la dirección local 127.0.0.1.', 403);
      const url = new URL(req.url, `http://${req.headers.host}`);
      if (url.pathname.startsWith('/api/')) {
        if (req.method === 'POST' && req.headers.origin !== `http://${req.headers.host}`) throw new SteamError('Origen de la solicitud no permitido.', 403);
        if (req.method === 'GET' && url.pathname === '/api/steam/status') return send(res, 200, { ready: true, achievementRefresh: true, configured: Boolean(client || envKey), profileId: snapshot?.profile.id || null });
        if (req.method === 'POST' && url.pathname === '/api/steam/import') {
          if (importing || activeAnalyses) throw new SteamError('Hay una consulta en curso. Espera a que termine.', 409);
          const input = await body(req);
          parseProfile(input.profile);
          if (importing || activeAnalyses) throw new SteamError('Hay una consulta en curso. Espera a que termine.', 409);
          const nextClient = input.apiKey || envKey ? new SteamClient(input.apiKey || envKey, fetchImpl) : client;
          if (!nextClient) throw new SteamError('Introduce tu clave de Steam Web API en el campo privado de NEXUS.');
          importing = true;
          const version = generation;
          try { const next = await nextClient.importProfile(input.profile); if (generation !== version) throw new SteamError('La conexión se ha cerrado. Vuelve a importar el perfil.', 409); client = nextClient; snapshot = next; cache.clear(); generation++; return send(res, 200, next); }
          finally { importing = false; }
        }
        if (req.method === 'POST' && url.pathname === '/api/steam/disconnect') {
          client = null; snapshot = null; cache.clear(); generation++; return send(res, 200, { disconnected: true });
        }
        const match = url.pathname.match(/^\/api\/steam\/games\/(\d+)\/achievements$/);
        if (req.method === 'POST' && match) {
          const input = await body(req);
          if (importing) throw new SteamError('Espera a que termine la importación.', 409);
          if (!client || !snapshot) throw new SteamError('Conecta de nuevo el perfil de Steam antes de analizar sus logros.', 409);
          const appid = Number(match[1]);
          if (!snapshot.games.some(game => game.id === appid)) throw new SteamError('Este juego no pertenece a la biblioteca importada.', 404);
          const cached = cache.get(appid);
          const version = generation;
          if (cached && (cached.pending || (!input.refresh && Date.now() - cached.created < 300000))) {
            const result = await cached.promise;
            if (generation !== version) throw new SteamError('La conexión ha cambiado. Vuelve a seleccionar el juego.', 409);
            return send(res, 200, result);
          }
          if (activeAnalyses >= 3) throw new SteamError('Hay varios análisis en curso. Espera un momento.', 429);
          activeAnalyses++;
          const pending = client.achievements(snapshot.profile.id, appid);
          const entry = {promise:pending, pending:true, created:Date.now()};
          cache.set(appid, entry);
          try { const result = await pending; entry.pending = false; entry.created = Date.now(); if (generation !== version) throw new SteamError('La conexión ha cambiado. Vuelve a seleccionar el juego.', 409); return send(res, 200, result); }
          catch (error) { if (generation === version) cache.delete(appid); throw error; }
          finally { activeAnalyses--; }
        }
        return send(res, 404, { error: 'Consulta no encontrada.' });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Método no permitido.' });
      const path = resolve(staticDir, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      if (!path.startsWith(resolve(staticDir) + sep) || !mime[extname(path)]) return send(res, 404, { error: 'Archivo no encontrado.' });
      const content = await readFile(path);
      res.writeHead(200, { 'Content-Type': mime[extname(path)], 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
      send(res, error instanceof SteamError ? error.status : 500, { error: error instanceof SteamError ? error.message : 'No se pudo completar la operación. Comprueba que NEXUS está preparado y vuelve a intentarlo.' });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.loadEnvFile('.env'); } catch (error) { if (error.code !== 'ENOENT') { console.error('No se pudo leer la configuración local.'); process.exit(1); } }
  const port = Number(process.env.NEXUS_PORT || 4174);
  if (!Number.isInteger(port) || port < 1 || port > 65535) { console.error('El puerto de NEXUS no es válido.'); process.exit(1); }
  const server = createNexusServer({ envKey: process.env.STEAM_API_KEY || '' });
  server.listen(port, '127.0.0.1', () => {
    console.log(`NEXUS listo en http://127.0.0.1:${port} · Mantén esta ventana abierta.`);
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      execFile('powershell.exe', ['-NoProfile', '-Command', `Start-Process 'http://127.0.0.1:${port}'`], { windowsHide: true }, error => {
        if (error) console.log(`Abre http://127.0.0.1:${port} en tu navegador.`);
      });
    }
  });
  server.on('error', () => { console.error('No se pudo iniciar NEXUS. Puede que ya esté abierto en el puerto elegido.'); process.exitCode = 1; });
}
