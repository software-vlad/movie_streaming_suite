// Movie Night hub — port 9532
// Homepage (hub-home.html) + Movie Gallery (gallery.html) + shared design assets
// + reverse proxy to Grand Cinema (5555) and TorrentFinder (8765).
const http = require('http');
const fs = require('fs');
const path = require('path');

const HUB_PORT = 9532;
const CINEMA_PORT = 5555;
const FINDER_PORT = 8765;
const CINEMA = `http://127.0.0.1:${CINEMA_PORT}`;
const FINDER = `http://127.0.0.1:${FINDER_PORT}`;

const SHARED_DIR = path.join(__dirname, 'shared');
const HOME_FILE = path.join(__dirname, 'hub-home.html');
const HOME_HTML = fs.readFileSync(HOME_FILE, 'utf8');
const HOME_BUF = Buffer.from(HOME_HTML, 'utf8');
const GALLERY_FILE = path.join(__dirname, 'gallery.html');

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const FINDER_API_PREFIXES = ['/api/search', '/api/best', '/api/browse', '/api/health', '/api/providers', '/api/stats'];

/* ── Tiny JSON GET with timeout (for hub stats) ───────────────────────────── */
function fetchJson(url, timeoutMs = 2500) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (result) => { if (!settled) { settled = true; resolve(result); } };
    const req = http.get(url, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { if (data.length < 4 * 1024 * 1024) data += chunk; });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) return done({ ok: false, status: res.statusCode, data: null });
        try { done({ ok: true, status: res.statusCode, data: JSON.parse(data) }); }
        catch { done({ ok: false, status: res.statusCode, data: null }); }
      });
      res.on('error', () => done({ ok: false, status: res.statusCode, data: null }));
    });
    req.setTimeout(timeoutMs, () => { req.destroy(new Error('timeout')); });
    req.on('error', () => done({ ok: false, data: null }));
  });
}

function ping(url, timeoutMs = 1800) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (ok) => { if (!settled) { settled = true; resolve(ok); } };
    const req = http.get(url, (res) => {
      res.resume();
      res.on('end', () => done(res.statusCode >= 200 && res.statusCode < 500));
      res.on('error', () => done(false));
    });
    req.setTimeout(timeoutMs, () => { req.destroy(new Error('timeout')); });
    req.on('error', () => done(false));
  });
}

/* ── Movie Gallery API (Cinemeta metadata, cached, no API key needed) ─────── */
const CINEMETA = 'https://v3-cinemeta.strem.io';
const GALLERY_GENRES = ['Action', 'Adventure', 'Animation', 'Biography', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Mystery', 'Romance', 'Sci-Fi', 'Sport', 'Thriller', 'War', 'Western'];
const galleryCache = new Map(); // key -> { exp, data }

async function fetchJsonRemote(url, timeoutMs = 12000, attempts = 2) {
  let lastErr;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        redirect: 'follow',
        headers: { 'User-Agent': 'MovieNight/1.0 (local home theater)', 'Accept': 'application/json' }
      });
      if (!res.ok) {
        const err = new Error('Upstream responded ' + res.status);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } catch (e) {
      lastErr = e;
      if (attempt + 1 < attempts) await new Promise(r => setTimeout(r, 400));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

function metahub(kind, size, id) {
  return id ? `https://images.metahub.space/${kind}/${size}/${id}/img` : '';
}

function trimCatalogMeta(m) {
  const id = m.imdb_id || (typeof m.id === 'string' && m.id.startsWith('tt') ? m.id : '');
  const rating = parseFloat(m.imdbRating);
  const year = m.year || (m.releaseInfo || '').match(/\d{4}/)?.[0] || '';
  return {
    id,
    name: m.name || 'Untitled',
    year: String(year || ''),
    rating: Number.isFinite(rating) && rating > 0 ? Math.round(rating * 10) / 10 : null,
    genres: Array.isArray(m.genre) ? m.genre.slice(0, 3) : (Array.isArray(m.genres) ? m.genres.slice(0, 3) : []),
    poster: metahub('poster', 'medium', id),
    background: metahub('background', 'medium', id)
  };
}

function trimDetailMeta(m) {
  const base = trimCatalogMeta(m);
  const names = (v) => (Array.isArray(v) ? v.filter(Boolean) : (v ? [v] : []));
  const trailer = (m.trailers || []).find(t => t && t.source) || (m.trailerStreams || []).find(t => t && (t.ytId || t.source));
  return {
    ...base,
    poster: metahub('poster', 'large', base.id),
    background: metahub('background', 'medium', base.id),
    releaseInfo: m.releaseInfo || base.year,
    runtime: m.runtime || '',
    description: m.description || '',
    director: names(m.director).slice(0, 3),
    cast: names(m.cast).slice(0, 6),
    genres: names(m.genre || m.genres).slice(0, 5),
    trailer: trailer ? (trailer.ytId || trailer.source) : ''
  };
}

async function galleryCached(key, ttlMs, loader) {
  const now = Date.now();
  const hit = galleryCache.get(key);
  if (hit && hit.exp > now) return hit.data;
  try {
    const data = await loader();
    galleryCache.set(key, { exp: now + ttlMs, data });
    if (galleryCache.size > 300) {
      for (const [k, v] of galleryCache) if (v.exp <= now) galleryCache.delete(k);
    }
    return data;
  } catch (err) {
    if (hit) return hit.data; // serve stale rather than fail
    throw err;
  }
}

async function handleGalleryApi(res, u, p) {
  try {
    if (p === '/api/gallery/catalog') {
      const genre = (u.searchParams.get('genre') || '').trim();
      if (genre && !GALLERY_GENRES.includes(genre)) return sendJson(res, 400, { error: 'Unknown genre' });
      let skip = parseInt(u.searchParams.get('skip') || '0', 10);
      if (!Number.isFinite(skip) || skip < 0) skip = 0;
      skip = Math.min(600, Math.floor(skip / 50) * 50);
      // Cinemeta only paginates the overall catalog — its genre lists are a single 50-title page
      // (genre=…/skip=… returns 404), so treat a genre view as a complete list.
      const paged = !genre;
      if (!paged) skip = 0;
      const parts = ['catalog', 'movie', 'top'];
      if (genre) parts.push('genre=' + encodeURIComponent(genre));
      if (skip > 0) parts.push('skip=' + skip);
      const key = 'catalog:' + parts.join('/');
      const data = await galleryCached(key, 10 * 60 * 1000, async () => {
        let raw;
        try {
          raw = await fetchJsonRemote(`${CINEMETA}/${parts.join('/')}.json`);
        } catch (err) {
          if (skip > 0 && err && err.status === 404) raw = { metas: [], hasMore: false };
          else throw err;
        }
        return {
          ok: true,
          items: (raw.metas || []).map(trimCatalogMeta).filter(x => x.id),
          hasMore: paged ? !!raw.hasMore : false,
          skip
        };
      });
      return sendJson(res, 200, data);
    }

    if (p === '/api/gallery/search') {
      const q = (u.searchParams.get('q') || '').trim().slice(0, 80);
      if (!q) return sendJson(res, 200, { ok: true, items: [] });
      const key = 'search:' + q.toLowerCase();
      const data = await galleryCached(key, 5 * 60 * 1000, async () => {
        const raw = await fetchJsonRemote(`${CINEMETA}/catalog/movie/top/search=${encodeURIComponent(q)}.json`);
        return { ok: true, items: (raw.metas || []).map(trimCatalogMeta).filter(x => x.id).slice(0, 36) };
      });
      return sendJson(res, 200, data);
    }

    if (p === '/api/gallery/meta') {
      const id = (u.searchParams.get('id') || '').trim().toLowerCase();
      if (!/^tt\d{6,10}$/.test(id)) return sendJson(res, 400, { error: 'Bad movie id' });
      const data = await galleryCached('meta:' + id, 30 * 60 * 1000, async () => {
        const raw = await fetchJsonRemote(`${CINEMETA}/meta/movie/${id}.json`);
        const meta = raw && raw.meta;
        if (!meta) throw new Error('No details found');
        return { ok: true, item: trimDetailMeta(meta) };
      });
      return sendJson(res, 200, data);
    }

    sendJson(res, 404, { error: 'Unknown gallery endpoint' });
  } catch (e) {
    console.warn('[gallery] ' + p + ' failed: ' + (e && e.message ? e.message : e));
    sendJson(res, 502, { error: 'Movie database is not responding right now', detail: e.message });
  }
}

async function buildStats() {
  const [lib, tor, settings, finderOk] = await Promise.all([
    fetchJson(`${CINEMA}/api/library`),
    fetchJson(`${CINEMA}/api/torrents`),
    fetchJson(`${CINEMA}/api/settings`),
    ping(`${FINDER}/`)
  ]);

  const cinemaOk = lib.ok && tor.ok;
  const library = Array.isArray(lib.data) ? lib.data : [];
  const torrents = Array.isArray(tor.data) ? tor.data : [];
  const recent = library
    .slice()
    .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))
    .slice(0, 16)
    .map(e => ({ id: e.id, name: e.name, size: e.size || 0, addedAt: e.addedAt || 0 }));

  const active = torrents.filter(t => (t.progress ?? 0) < 1);
  const totalSpeed = torrents.reduce((sum, t) => sum + (t.downloadSpeed || 0), 0);

  return {
    at: Date.now(),
    cinema: {
      ok: cinemaOk,
      libraryCount: library.length,
      librarySize: library.reduce((sum, e) => sum + (e.size || 0), 0),
      activeTorrents: torrents.length,
      activeDownloads: active.length,
      totalSpeed,
      limitKBps: settings.ok && settings.data ? settings.data.downloadLimitKBps : null
    },
    recent,
    finder: { ok: finderOk }
  };
}

/* ── Reverse proxy (pipes request bodies for every method) ────────────────── */
function proxyPath(req, res, targetPort, targetPath) {
  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (k === 'host' || k === 'connection' || k === 'keep-alive' || k === 'proxy-connection' || k === 'transfer-encoding' || k === 'upgrade') continue;
    headers[k] = v;
  }
  headers.host = `127.0.0.1:${targetPort}`;

  const proxyReq = http.request({
    hostname: '127.0.0.1',
    port: targetPort,
    path: targetPath,
    method: req.method,
    headers
  }, (proxyRes) => {
    if (res.headersSent) { proxyRes.resume(); return; }
    const outHeaders = { ...proxyRes.headers, 'access-control-allow-origin': '*' };
    delete outHeaders.connection;
    delete outHeaders['keep-alive'];
    delete outHeaders['transfer-encoding'];
    res.writeHead(proxyRes.statusCode || 502, outHeaders);
    proxyRes.pipe(res);
    proxyRes.on('error', () => { try { res.destroy(); } catch {} });
  });

  proxyReq.on('error', (e) => {
    if (res.headersSent) { try { res.destroy(); } catch {} return; }
    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Proxy error to port ${targetPort}: ${e.message}`);
  });

  // If the browser aborts (seek, tab close), stop the upstream request too.
  res.on('close', () => {
    if (!res.writableEnded) { try { proxyReq.destroy(); } catch {} }
  });

  if (req.method === 'GET' || req.method === 'HEAD') proxyReq.end();
  else req.pipe(proxyReq);
}

function sendJson(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': body.length });
  res.end(body);
}

function serveShared(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return true; }
  let rel;
  try { rel = decodeURIComponent(pathname.slice('/shared/'.length)); }
  catch { res.writeHead(400); res.end('Bad request'); return true; }
  const full = path.resolve(SHARED_DIR, rel);
  if (!full.startsWith(SHARED_DIR + path.sep)) { res.writeHead(403); res.end('Forbidden'); return true; }
  fs.stat(full, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); return; }
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'public, max-age=300'
    });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(full).pipe(res);
  });
  return true;
}

const server = http.createServer(async (req, res) => {
  let u;
  try { u = new URL(req.url, `http://${req.headers.host || 'localhost'}`); }
  catch { res.writeHead(400); res.end('Bad request'); return; }
  const p = u.pathname;

  // Homepage
  if (p === '/' || p === '/index.html' || p === '/hub') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Content-Length': HOME_BUF.length });
    res.end(req.method === 'HEAD' ? undefined : HOME_BUF);
    return;
  }

  // Movie Gallery
  if (p === '/gallery' || p === '/gallery/index.html') {
    res.writeHead(302, { Location: '/gallery/' + u.search }); res.end(); return;
  }
  if (p === '/gallery/') {
    fs.readFile(GALLERY_FILE, (err, buf) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Gallery page not found'); return; }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Content-Length': buf.length });
      res.end(req.method === 'HEAD' ? undefined : buf);
    });
    return;
  }

  // Movie Gallery metadata API (Cinemeta proxy + cache)
  if (p === '/api/gallery/catalog' || p === '/api/gallery/search' || p === '/api/gallery/meta') {
    await handleGalleryApi(res, u, p);
    return;
  }

  // Shared design assets
  if (p.startsWith('/shared/')) { serveShared(req, res, p); return; }
  if (p === '/favicon.ico' || p === '/favicon.svg') {
    const icon = path.join(SHARED_DIR, 'favicon.svg');
    fs.readFile(icon, (err, buf) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' });
      res.end(buf);
    });
    return;
  }

  // Live stats for the homepage
  if (p === '/api/hub/stats') {
    try { sendJson(res, 200, await buildStats()); }
    catch (e) { sendJson(res, 200, { at: Date.now(), cinema: { ok: false }, finder: { ok: false }, recent: [], error: e.message }); }
    return;
  }

  // Clean prefix redirects
  if (p === '/cinema') { res.writeHead(302, { Location: '/cinema/' + u.search }); res.end(); return; }
  if (p === '/finder') { res.writeHead(302, { Location: '/finder/' + u.search }); res.end(); return; }

  // Proxied apps
  if (p.startsWith('/cinema/')) {
    proxyPath(req, res, CINEMA_PORT, (p.replace(/^\/cinema/, '') || '/') + u.search);
    return;
  }
  if (p.startsWith('/finder/')) {
    proxyPath(req, res, FINDER_PORT, (p.replace(/^\/finder/, '') || '/') + u.search);
    return;
  }

  // APIs
  if (p.startsWith('/api/')) {
    const toFinder = FINDER_API_PREFIXES.some(prefix => p === prefix || p.startsWith(prefix + '/'));
    proxyPath(req, res, toFinder ? FINDER_PORT : CINEMA_PORT, p + u.search);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found. Use / for Home, /gallery/ for the Movie Gallery, /cinema/ for Movies or /finder/ for Find a Movie.');
});

server.listen(HUB_PORT, '0.0.0.0', () => {
  console.log(`🎬 Movie Night hub: http://localhost:${HUB_PORT}   (Gallery at /gallery/)`);
  console.log(`   → Grand Cinema:   ${CINEMA}   (proxied at /cinema/)`);
  console.log(`   → TorrentFinder:  ${FINDER}   (proxied at /finder/)`);
});
