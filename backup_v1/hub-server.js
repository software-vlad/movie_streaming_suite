// Movie Streaming Suite hub — port 9532
// Homepage with YouTube OG light theme (red/white/grey), Google Fonts, logo.
const http = require('http');

const HUB_PORT = 9532;
const CINEMA = 'http://127.0.0.1:5555';
const FINDER = 'http://127.0.0.1:8765';

const HOMEPAGE = `
<!DOCTYPE html>
<html lang="en">
<head>
<link href="https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&family=YouTube+Sans:wght@400;500;700&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Movie Streaming Suite</title>
<style>
  :root {
    --youtube-red: #ff0000;
    --youtube-red-hover: #cc0000;
    --bg: #ffffff;
    --surface: #f9f9f9;
    --surface2: #f1f1f1;
    --border: #e0e0e0;
    --text: #0f0f0f;
    --text2: #5f6368;
    --muted: #9aa0a6;
    --accent: #ff0000;
    --accent-hover: #cc0000;
    --radius: 8px;
    --radius-sm: 4px;
    --shadow: 0 1px 2px rgba(0,0,0,0.1);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html { scroll-behavior: smooth; }
  body {
    font-family: 'YouTube Sans', 'Roboto', sans-serif;
    background: var(--bg);
    color: var(--text);
    min-height: 100vh;
    line-height: 1.4;
  }
  /* Header */
  header {
    position: sticky;
    top: 0;
    z-index: 100;
    background: var(--bg);
    border-bottom: 1px solid var(--border);
    height: 56px;
  }
  .header-inner {
    max-width: 1536px;
    margin: 0 auto;
    padding: 0 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 100%;
  }
  .logo {
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    font-family: 'YouTube Sans', 'Roboto', sans-serif;
    font-weight: 700;
    font-size: 1.5rem;
    color: var(--youtube-red);
    text-decoration: none;
    letter-spacing: -0.5px;
  }
  .logo-img {
    width: 32px;
    height: 32px;
    object-fit: contain;
  }
  .search-wrap {
    flex: 1;
    max-width: 720px;
    margin: 0 32px;
    display: flex;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    overflow: hidden;
    background: var(--surface);
  }
  .search-wrap input {
    flex: 1;
    border: none;
    background: transparent;
    padding: 10px 16px;
    font-family: inherit;
    font-size: 1rem;
    color: var(--text);
    outline: none;
  }
  .search-wrap button {
    background: var(--surface2);
    border: none;
    border-left: 1px solid var(--border);
    padding: 0 16px;
    cursor: pointer;
    color: var(--text);
    font-family: inherit;
    font-weight: 500;
  }
  .search-wrap button:hover { background: var(--border); }
  .nav-actions { display: flex; align-items: center; gap: 16px; }
  .nav-btn {
    background: none;
    border: none;
    cursor: pointer;
    padding: 8px;
    color: var(--text);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .nav-btn:hover { background: rgba(0,0,0,0.05); }
  .nav-btn.red { color: var(--youtube-red); }
  .nav-btn.red:hover { background: rgba(255,0,0,0.1); }
  .user-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--youtube-red);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.9rem;
  }

  /* Main */
  main {
    max-width: 1536px;
    margin: 0 auto;
    padding: 24px;
  }
  .hero {
    display: flex;
    align-items: center;
    gap: 24px;
    margin-bottom: 32px;
    padding: 32px;
    background: var(--surface);
    border-radius: var(--radius);
    border: 1px solid var(--border);
  }
  .hero-text { flex: 1; }
  .hero h1 {
    font-size: 2.25rem;
    font-weight: 700;
    color: var(--text);
    margin-bottom: 8px;
    letter-spacing: -0.5px;
  }
  .hero p {
    color: var(--text2);
    font-size: 1.1rem;
  }
  .hero-actions { display: flex; gap: 12px; margin-top: 20px; }
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 12px 24px;
    border-radius: var(--radius-sm);
    font-weight: 500;
    font-size: 0.95rem;
    cursor: pointer;
    border: none;
    font-family: inherit;
    text-decoration: none;
    transition: all 0.15s;
  }
  .btn.red {
    background: var(--youtube-red);
    color: #fff;
  }
  .btn.red:hover { background: var(--youtube-red-hover); }
  .btn.ghost {
    background: var(--surface2);
    color: var(--text);
    border: 1px solid var(--border);
  }
  .btn.ghost:hover { background: var(--border); }

  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  .tile {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: transform 0.15s, box-shadow 0.15s;
  }
  .tile:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
  .tile-body { padding: 24px; flex: 1; }
  .tile h2 {
    font-size: 1.25rem;
    font-weight: 700;
    color: var(--text);
    margin-bottom: 12px;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .tile h2 .red-dot {
    width: 10px;
    height: 10px;
    background: var(--youtube-red);
    border-radius: 50%;
  }
  .tile p {
    color: var(--text2);
    font-size: 0.95rem;
    margin-bottom: 20px;
    line-height: 1.5;
  }
  .tile-cta {
    padding: 16px 24px;
    border-top: 1px solid var(--border);
    background: var(--surface2);
  }
  .tile-cta .btn { width: 100%; justify-content: center; }

  iframe {
    width: 100%;
    height: 560px;
    border: none;
    border-radius: var(--radius-sm);
    background: #000;
    display: block;
  }

  .note {
    margin-top: 32px;
    padding: 24px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    font-size: 0.9rem;
    color: var(--text2);
  }
  .note b { color: var(--text); }

  @media (max-width: 768px) {
    .grid { grid-template-columns: 1fr; }
    .search-wrap { max-width: none; }
    .hero { flex-direction: column; padding: 24px; }
    main { padding: 16px; }
  }
</style>
</head>
<body>
  <header>
    <div class="header-inner">
      <a href="/" class="logo">
        <img src="https://storage.googleapis.com/ytc_logo/logo_white_red.svg" class="logo-img" alt="logo" onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2232%22 height=%2232%22 viewBox=%220 0 32 32%22><rect width=%2232%22 height=%2232%22 fill=%22%23ff0000%22 rx=%226%22/><text x=%2250%%22 y=%2260%%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%23fff%22 font-family=%22Arial%22 font-size=%2218%22 font-weight=%22bold%22>🎬</text></svg>'">
        <span>Grand Cinema</span>
      </a>
      <div class="search-wrap">
        <input type="text" placeholder="Search movies & subtitles...">
        <button>Search</button>
      </div>
      <div class="nav-actions">
        <a href="/cinema/" class="nav-btn download-btn" title="Download" style="background:var(--youtube-red);color:#fff;">
  ⬇
</a>
        <button class="nav-btn" title="Library">📚</button>
        <div class="user-avatar">KS</div>
      </div>
    </div>
  </header>
  <main>
    <div class="hero">
      <div class="hero-text">
        <h1>Movie Streaming Suite</h1>
        <p>Stream torrents, find subtitles, watch anywhere. Built for speed.</p>
        <div class="hero-actions">
          <a href="/cinema/" class="btn red">▶ Watch Grand Cinema</a>
          <a href="/finder/" class="btn ghost">🔍 Torrent Finder</a>
          <a href="https://webtorrent.io/" target="_blank" class="btn ghost" title="Download WebTorrent" style="display:inline-flex;align-items:center;gap:6px;">
            <img src="data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23ff0000%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><path d=%22M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4%22/><polyline points=%227 10 12 15 17 10%22/><line x1=%2212%22 y1=%2215%22 x2=%2212%22 y2=%223%22/></svg>" alt="download" style="width:16px;height:16px;">
            ⬇ Download WebTorrent
          </a>
        </div>
      </div>
    </div>
    <div class="grid">
      <div class="tile">
        <div class="tile-body">
          <h2><span class="red-dot"></span> Grand Cinema — Streamer</h2>
          <p>WebTorrent streaming with embedded subtitle search, custom player controls, font/shift controls, VLC integration, speed limiting, and persistent library state.</p>
        </div>
        <div class="tile-cta">
          <a href="/cinema/" class="btn red">▶ Open Cinema</a>
        </div>
      </div>
      <div class="tile">
        <div class="tile-body">
          <h2><span class="red-dot"></span> Torrent Finder — Search</h2>
          <p>Multi-node torrent aggregator (PirateBay, YTS, SolidTorrents) with swarm-health scoring and magnet extraction.</p>
        </div>
        <div class="tile-cta">
          <a href="/finder/" class="btn ghost">🔍 Open Finder</a>
        </div>
      </div>
    </div>
    <div class="note">
      <b>Hub:</b> http://localhost:9532 &nbsp;|&nbsp; <b>Cinema:</b> http://localhost:5555 &nbsp;|&nbsp; <b>Finder:</b> http://localhost:8765<br>
      Both apps run locally on your machine. All streaming is local WebTorrent — nothing leaves your network.
    </div>
  </main>
</body>
</html>
`;

function proxyPath(req, res, target, path) {
  const options = {
    hostname: '127.0.0.1',
    port: target,
    path: path,
    method: req.method,
    headers: { ...req.headers, host: '127.0.0.1:' + target }
  };
  delete options.headers.host;
  const proxyReq = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, { ...proxyRes.headers, 'access-control-allow-origin': '*' });
    proxyRes.pipe(res);
  });
  proxyReq.on('error', (e) => {
    res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end('Proxy error to ' + target + ': ' + e.message);
  });
  if (req.method === 'POST' || req.method === 'PUT') req.pipe(proxyReq);
  else proxyReq.end();
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, `http://${req.headers.host}`);
  if (u.pathname === '/' || u.pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(HOMEPAGE);
  } else if (u.pathname.startsWith('/cinema')) {
    const stripped = u.pathname.replace(/^\/cinema/, '') || '/';
    proxyPath(req, res, 5555, stripped + u.search);
  } else if (u.pathname.startsWith('/finder')) {
    const stripped = u.pathname.replace(/^\/finder/, '') || '/';
    proxyPath(req, res, 8765, stripped + u.search);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found. Use / for the hub, /cinema or /finder to proxy.');
  }
});

server.listen(HUB_PORT, '0.0.0.0', () => {
  console.log(`🎬 Movie Streaming Suite hub: http://localhost:${HUB_PORT}`);
  console.log(`   → Grand Cinema:   ${CINEMA}   (iframe at /cinema)`);
  console.log(`   → TorrentFinder:  ${FINDER}   (iframe at /finder)`);
});
