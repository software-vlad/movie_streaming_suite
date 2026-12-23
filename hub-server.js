// Movie Streaming Suite hub — port 9532
// Homepage with shared theme system (uppercase variables), dark mode + colorways,
// similar UI/UX across all three services. Removed WebTorrent download button.
const http = require('http');

const HUB_PORT = 9532;
const CINEMA = 'http://127.0.0.1:5555';
const FINDER = 'http://127.0.0.1:8765';

// ═══════════════════════════════════════════════════════════════════════════════
// THEME VARIABLES — swap --theme on :root to change colorway.
// All colors/fonts/sizes live here; nothing hardcoded elsewhere.
// ═══════════════════════════════════════════════════════════════════════════════

const THEME_CSS = `
:root {
    /* Theme selector — controlled by JS via data-theme attribute */
    --theme: light-red;

    /* ── Shared base ── */
    --FONT-BODY: 'YouTube Sans', 'Roboto', sans-serif;
    --FONT-MONO: 'JetBrains Mono', monospace;
    --FONT-SIZE-BASE: 13px;
    --FONT-SIZE-SM: 11px;
    --FONT-SIZE-LG: 15px;
    --RADIUS: 8px;
    --RADIUS-SM: 4px;
    --SHADOW: 0 1px 2px rgba(0,0,0,0.08);
    --SHADOW-LG: 0 24px 64px rgba(0,0,0,0.12);
    --TRANSITION: all 0.15s ease;

    /* ── light-red (default YouTube OG) ── */
    --C-BG: #ffffff;
    --C-SURFACE: #f9f9f9;
    --C-SURFACE-2: #f1f1f1;
    --C-BORDER: #e0e0e0;
    --C-TEXT: #0f0f0f;
    --C-TEXT-2: #5f6368;
    --C-MUTED: #9aa0a6;
    --C-ACCENT: #ff0000;
    --C-ACCENT-HOVER: #cc0000;
    --C-ACCENT-FAINT: rgba(255,0,0,0.08);
    --C-ACCENT-BORDER: rgba(255,0,0,0.14);

    /* ── dark ── */
    --theme-dark-C-BG: #0f0f0f;
    --theme-dark-C-SURFACE: #1a1a1a;
    --theme-dark-C-SURFACE-2: #242424;
    --theme-dark-C-BORDER: #333333;
    --theme-dark-C-TEXT: #ffffff;
    --theme-dark-C-TEXT-2: #a0a0a0;
    --theme-dark-C-MUTED: #666666;
    --theme-dark-C-ACCENT: #ff0000;
    --theme-dark-C-ACCENT-HOVER: #cc0000;
    --theme-dark-C-ACCENT-FAINT: rgba(255,0,0,0.15);
    --theme-dark-C-ACCENT-BORDER: rgba(255,0,0,0.25);

    /* ── red-black ── */
    --theme-redblack-C-BG: #110000;
    --theme-redblack-C-SURFACE: #1a0000;
    --theme-redblack-C-SURFACE-2: #2a0000;
    --theme-redblack-C-BORDER: #3a0000;
    --theme-redblack-C-TEXT: #ffffff;
    --theme-redblack-C-TEXT-2: #e0e0e0;
    --theme-redblack-C-MUTED: #888888;
    --theme-redblack-C-ACCENT: #ff3333;
    --theme-redblack-C-ACCENT-HOVER: #ff0000;
    --theme-redblack-C-ACCENT-FAINT: rgba(255,0,0,0.2);
    --theme-redblack-C-ACCENT-BORDER: rgba(255,0,0,0.3);

    /* ── cream ── */
    --theme-cream-C-BG: #fffbf0;
    --theme-cream-C-SURFACE: #fff3dd;
    --theme-cream-C-SURFACE-2: #ffe8b3;
    --theme-cream-C-BORDER: #e8d0a0;
    --theme-cream-C-TEXT: #3a2e1e;
    --theme-cream-C-TEXT-2: #6b5b4b;
    --theme-cream-C-MUTED: #9b8b7b;
    --theme-cream-C-ACCENT: #c41e1e;
    --theme-cream-C-ACCENT-HOVER: #a51515;
    --theme-cream-C-ACCENT-FAINT: rgba(196,30,30,0.1);
    --theme-cream-C-ACCENT-BORDER: rgba(196,30,30,0.2);

    /* ── Resolved colors ── */
    --bg: var(--C-BG);
    --surface: var(--C-SURFACE);
    --surface2: var(--C-SURFACE-2);
    --border: var(--C-BORDER);
    --text: var(--C-TEXT);
    --text2: var(--C-TEXT-2);
    --muted: var(--C-MUTED);
    --accent: var(--C-ACCENT);
    --accent-hover: var(--C-ACCENT-HOVER);
    --accent-faint: var(--C-ACCENT-FAINT);
    --accent-border: var(--C-ACCENT-BORDER);
}

[data-theme="dark"] {
    --bg: var(--theme-dark-C-BG);
    --surface: var(--theme-dark-C-SURFACE);
    --surface2: var(--theme-dark-C-SURFACE-2);
    --border: var(--theme-dark-C-BORDER);
    --text: var(--theme-dark-C-TEXT);
    --text2: var(--theme-dark-C-TEXT-2);
    --muted: var(--theme-dark-C-MUTED);
    --accent: var(--theme-dark-C-ACCENT);
    --accent-hover: var(--theme-dark-C-ACCENT-HOVER);
    --accent-faint: var(--theme-dark-C-ACCENT-FAINT);
    --accent-border: var(--theme-dark-C-ACCENT-BORDER);
}
[data-theme="redblack"] {
    --bg: var(--theme-redblack-C-BG);
    --surface: var(--theme-redblack-C-SURFACE);
    --surface2: var(--theme-redblack-C-SURFACE-2);
    --border: var(--theme-redblack-C-BORDER);
    --text: var(--theme-redblack-C-TEXT);
    --text2: var(--theme-redblack-C-TEXT-2);
    --muted: var(--theme-redblack-C-MUTED);
    --accent: var(--theme-redblack-C-ACCENT);
    --accent-hover: var(--theme-redblack-C-ACCENT-HOVER);
    --accent-faint: var(--theme-redblack-C-ACCENT-FAINT);
    --accent-border: var(--theme-redblack-C-ACCENT-BORDER);
}
[data-theme="cream"] {
    --bg: var(--theme-cream-C-BG);
    --surface: var(--theme-cream-C-SURFACE);
    --surface2: var(--theme-cream-C-SURFACE-2);
    --border: var(--theme-cream-C-BORDER);
    --text: var(--theme-cream-C-TEXT);
    --text2: var(--theme-cream-C-TEXT-2);
    --muted: var(--theme-cream-C-MUTED);
    --accent: var(--theme-cream-C-ACCENT);
    --accent-hover: var(--theme-cream-C-ACCENT-HOVER);
    --accent-faint: var(--theme-cream-C-ACCENT-FAINT);
    --accent-border: var(--theme-cream-C-ACCENT-BORDER);

    /* ════════════════════════════════════════════════════════════════════════════════════════════════
       SENIOR MODE — large fonts, big buttons, high contrast
       ═══════════════════════════════════════════════════════════════════════════════════════════════ */
    html { font-size: 17px; }
    body { font-size: 1.1rem; line-height: 1.5; }
    .card { padding: 22px !important; }
    .panel-title { font-size: 1.05rem; margin-bottom: 12px; }
    input, select, button { font-size: 1.1rem !important; padding: 14px 20px !important; border-radius: 8px !important; }
    .btn { font-size: 1.15rem !important; padding: 14px 28px !important; }
    .btn-sm { font-size: 1rem !important; padding: 10px 20px !important; }
    .nav-btn { padding: 12px 22px; font-size: 1.1rem; font-weight: 600; border-radius: 8px; }
    .speed-row { padding: 14px 18px; font-size: 1.1rem; }
    .scroll-list { max-height: 420px !important; font-size: 1.05rem !important; }
    .theme-chip { width: 30px; height: 30px; }
}

*,
*::before,
*::after { margin: 0; padding: 0; box-sizing: border-box; }

html { scroll-behavior: smooth; }

body {
    font-family: var(--FONT-BODY);
    background: var(--bg);
    color: var(--text);
    min-height: 100vh;
    line-height: 1.4;
    font-size: var(--FONT-SIZE-BASE);
}

/* ═════════════════════════════════════════════════════════════════════════════
   HEADER
   ════════════════════════════════════════════════════════════════════════════ */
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
    font-family: var(--FONT-BODY);
    font-weight: 700;
    font-size: 1.5rem;
    color: var(--accent);
    text-decoration: none;
    letter-spacing: -0.5px;
}

.logo-img {
    width: 32px;
    height: 32px;
    border-radius: var(--RADIUS-SM);
    object-fit: contain;
    background: var(--accent);
    display: inline-block;
}

.search-wrap {
    flex: 1;
    max-width: 720px;
    margin: 0 32px;
    display: flex;
    border: 1px solid var(--border);
    border-radius: var(--RADIUS-SM);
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
    font-size: var(--FONT-SIZE-BASE);
}

.search-wrap button:hover { background: var(--border); }

.nav-actions { display: flex; align-items: center; gap: 10px; }

.nav-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 8px 14px;
    border: 1px solid var(--border);
    border-radius: var(--RADIUS-SM);
    background: var(--surface2);
    color: var(--text);
    font-size: var(--FONT-SIZE-SM);
    font-weight: 500;
    cursor: pointer;
    font-family: inherit;
    text-decoration: none;
    transition: var(--TRANSITION);
}
.nav-btn:hover { background: var(--border); border-color: var(--accent); color: var(--accent-hover); }
.nav-btn.active { background: var(--accent); color: #fff; border-color: var(--accent); }

.user-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--accent);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.85rem;
    border: 1px solid var(--accent-border);
}

/* Theme switcher chips */
.theme-switcher {
    display: flex;
    gap: 4px;
    align-items: center;
    border: 1px solid var(--border);
    background: var(--surface2);
    border-radius: var(--RADIUS-SM);
    padding: 2px;
}

.theme-chip {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    border: 2px solid var(--border);
    cursor: pointer;
    transition: var(--TRANSITION);
}

.theme-chip.active { border-color: var(--accent); transform: scale(1.15); }
.theme-chip.light-red { background: #ffffff; }
.theme-chip.dark { background: #0f0f0f; }
.theme-chip.redblack { background: #110000; }
.theme-chip.cream { background: #fffbf0; }

/* ═════════════════════════════════════════════════════════════════════════════
   MAIN
   ════════════════════════════════════════════════════════════════════════════ */
main {
    max-width: 1536px;
    margin: 0 auto;
    padding: 32px 24px;
}

.hero {
    display: flex;
    align-items: center;
    gap: 32px;
    margin-bottom: 40px;
    padding: 40px 48px;
    background: var(--surface);
    border-radius: var(--RADIUS);
    border: 1px solid var(--border);
}

.hero-text { flex: 1; }

.hero h1 {
    font-size: 2.5rem;
    font-weight: 800;
    color: var(--text);
    margin-bottom: 10px;
    letter-spacing: -0.5px;
    line-height: 1.1;
}

.hero h1 span { color: var(--accent); }

.hero p {
    color: var(--text2);
    font-size: 1.2rem;
    margin-bottom: 24px;
    line-height: 1.5;
}

.hero-actions { display: flex; gap: 12px; }

.btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 12px 24px;
    border-radius: var(--RADIUS-SM);
    font-weight: 600;
    font-size: 0.95rem;
    cursor: pointer;
    border: none;
    font-family: inherit;
    text-decoration: none;
    transition: var(--TRANSITION);
    white-space: nowrap;
}

.btn.red {
    background: var(--accent);
    color: #fff;
    box-shadow: 0 0 14px rgba(255,0,0,0.25);
}

.btn.red:hover { background: var(--accent-hover); }

.btn.ghost {
    background: var(--surface2);
    color: var(--text);
    border: 1px solid var(--border);
}

.btn.ghost:hover { background: var(--border); }

/* ═════════════════════════════════════════════════════════════════════════════
   GRID / TILES
   ════════════════════════════════════════════════════════════════════════════ */
.grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
}

.tile {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--RADIUS);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: transform 0.15s, box-shadow 0.15s;
}

.tile:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.08); }

.tile-body { padding: 26px 28px; flex: 1; }

.tile h2 {
    font-size: 1.25rem;
    font-weight: 700;
    color: var(--text);
    margin-bottom: 10px;
    display: flex;
    align-items: center;
    gap: 10px;
}

.tile h2 .red-dot {
    width: 10px;
    height: 10px;
    background: var(--accent);
    border-radius: 50%;
}

.tile p {
    color: var(--text2);
    font-size: 0.95rem;
    margin-bottom: 0;
    line-height: 1.6;
}

.tile-cta {
    padding: 16px 28px;
    border-top: 1px solid var(--border);
    background: var(--surface2);
}

.tile-cta .btn { width: 100%; justify-content: center; }

/* Iframe embeds */
iframe {
    width: 100%;
    height: 560px;
    border: none;
    border-radius: var(--RADIUS-SM);
    background: #000;
    display: block;
}

/* Note / footer */
.note {
    margin-top: 40px;
    padding: 26px 28px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--RADIUS);
    font-size: var(--FONT-SIZE-SM);
    color: var(--text2);
    line-height: 1.7;
}

.note b { color: var(--text); }

/* Responsive */
@media (max-width: 768px) {
    .grid { grid-template-columns: 1fr; }
    .search-wrap { max-width: none; margin: 0 16px; }
    .hero { flex-direction: column; padding: 24px; text-align: center; }
    .hero-actions { justify-content: center; }
    main { padding: 16px; }
    header { padding: 0 16px; }
}
`;

const HOMEPAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Movie Streaming Suite — Grand Cinema</title>
<link href="https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&family=YouTube+Sans:wght@400;500;700&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
<style>${THEME_CSS}</style>
</head>
<body>

<header>
    <div class="header-inner">
        <a href="/" class="logo">
            <div class="logo-img">🎬</div>
            <span>Grand Cinema</span>
        </a>
        <div class="search-wrap">
            <input type="text" placeholder="Search movies &amp; subtitles…">
            <button>Search</button>
        </div>
        <div class="nav-actions">
            <a href="/cinema/" class="nav-btn" title="Grand Cinema">🎬</a>
            <button class="nav-btn red" title="Torrent Finder" onclick="location.href='/finder/'">🔍</a>
            <div class="user-avatar">KS</div>
        </div>
    </div>

    <div class="theme-switcher" title="Theme">
        <div class="theme-chip light-red active" data-theme="light-red" onclick="setTheme(this, 'light-red')"></div>
        <div class="theme-chip dark" data-theme="dark" onclick="setTheme(this, 'dark')"></div>
        <div class="theme-chip redblack" data-theme="redblack" onclick="setTheme(this, 'redblack')"></div>
        <div class="theme-chip cream" data-theme="cream" onclick="setTheme(this, 'cream')"></div>
    </div>
</header>

<main>
    <div class="hero">
        <div class="hero-text">
            <h1>Movie <span>Streaming Suite</span></h1>
            <p>Stream torrents, find subtitles, watch anywhere. Built for speed.</p>
            <div class="hero-actions">
                <a href="/cinema/" class="btn red">▶ Watch Grand Cinema</a>
                <a href="/finder/" class="btn ghost">🔍 Torrent Finder</a>
            </div>
        </div>
    </div>

    <div class="grid">
        <div class="tile">
            <div class="tile-body">
                <h2><span class="red-dot"></span> Grand Cinema — Streamer</h2>
                <p>WebTorrent streaming with embedded subtitle search, custom player controls, subtitle themes/shift, VLC integration, speed limiting, and persistent library state.</p>
            </div>
            <div class="tile-cta">
                <a href="/cinema/" class="btn red">▶ Open Cinema</a>
            </div>
        </div>
        <div class="tile">
            <div class="tile-body">
                <h2><span class="red-dot"></span> Torrent Finder — Search</h2>
                <p>Multi-node torrent aggregator (PirateBay, YTS, SolidTorrents) with swarm-health scoring and instant magnet extraction.</p>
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

<script>
function setTheme(el, t) {
    document.documentElement.setAttribute('data-theme', t);
    document.querySelectorAll('.theme-chip').forEach(c => {
        c.classList.toggle('active', c === el);
    });
    localStorage.setItem('hub-theme', t);
}
(function() {
    const saved = localStorage.getItem('hub-theme');
    if (saved) {
        const chip = document.querySelector('.theme-chip[data-theme="' + saved + '"]');
        document.documentElement.setAttribute('data-theme', saved);
        if (chip) chip.classList.add('active');
    }
})();
</script>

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
  } else if (u.pathname.startsWith('/api/search') || u.pathname.startsWith('/api/best') || u.pathname.startsWith('/api/browse')) {
    // Proxy finder GET API calls through hub
    proxyPath(req, res, 8765, u.pathname + u.search);
  } else if (u.pathname === '/api/torrent' && req.method === 'POST') {
    // Proxy POST /api/torrent to cinema (send-to-cinema from finder)
    proxyPath(req, res, 5555, u.pathname + u.search);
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
