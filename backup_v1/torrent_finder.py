#!/usr/bin/env python3
"""
==============================================================================
⚡ TorrentFinder v3.0 - Next-Gen Decentralized Torrent Search Engine
==============================================================================
- Backend: FastAPI + Uvicorn High-Speed Async Engine
- Multi-Node Parallel Aggregator: PirateBay, YTS, SolidTorrents
- Intelligent Swarm Health Scoring Algorithm
- Premium Vercel/Linear-style Dark Glassmorphism Landing Page & Web UI
- Automatic macOS Port Conflict Resolver (Default: 8765)
- Full CLI & Scripting Integration (`--cli` & `--best`)
"""

import sys
import os
import json
import ssl
import urllib.request
import urllib.parse
import re
import socket
import argparse
import webbrowser
from concurrent.futures import ThreadPoolExecutor, as_completed

from fastapi import FastAPI, Query
from fastapi.responses import HTMLResponse, JSONResponse
import uvicorn

# ==============================================================================
# NETWORK & SYSTEM HELPERS
# ==============================================================================

SSL_CTX = ssl.create_default_context()
SSL_CTX.check_hostname = False
SSL_CTX.verify_mode = ssl.CERT_NONE

HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
}

def format_bytes(size_bytes):
    try:
        size_bytes = int(size_bytes)
    except (ValueError, TypeError):
        return "Unknown Size"
    if size_bytes == 0:
        return "0 B"
    for unit in ['B', 'KB', 'MB', 'GB', 'TB']:
        if size_bytes < 1024.0:
            return f"{size_bytes:.2f} {unit}"
        size_bytes /= 1024.0
    return f"{size_bytes:.2f} PB"

def find_available_port(start_port=8765, max_attempts=50):
    """Dynamically finds an open port to prevent 'Address already in use' errors."""
    for port in range(start_port, start_port + max_attempts):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            if s.connect_ex(('127.0.0.1', port)) != 0:
                return port
    return start_port

# ==============================================================================
# MULTI-NODE PROVIDER SCRAPERS
# ==============================================================================

def query_piratebay(query):
    results = []
    try:
        url = f"https://apibay.org/q.php?q={urllib.parse.quote(query)}"
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=6, context=SSL_CTX) as response:
            data = json.loads(response.read().decode())
            if isinstance(data, list) and len(data) > 0 and data[0].get('id') != '0':
                for item in data:
                    h = item.get('info_hash', '')
                    if not h:
                        continue
                    title = item.get('name', 'Unknown')
                    seeds = int(item.get('seeders', 0))
                    leechs = int(item.get('leechers', 0))
                    size = format_bytes(item.get('size', 0))
                    magnet = f"magnet:?xt=urn:btih:{h}&dn={urllib.parse.quote(title)}&tr=udp%3A%2F%2Ftracker.coppersurfer.tk%3A6969%2Fannounce&tr=udp%3A%2F%2Ftracker.openbittorrent.com%3A80&tr=udp%3A%2F%2Fopen.demonii.com%3A1337&tr=udp%3A%2F%2Ftracker.opentrackr.org%3A1337%2Fannounce"
                    results.append({
                        "hash": h.lower(),
                        "title": title,
                        "seeders": seeds,
                        "leechers": leechs,
                        "size": size,
                        "raw_bytes": int(item.get('size', 0)),
                        "provider": "ThePirateBay",
                        "magnet": magnet
                    })
    except Exception:
        pass
    return results

def query_yts(query):
    results = []
    try:
        url = f"https://yts.mx/api/v2/list_movies.json?query_term={urllib.parse.quote(query)}"
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=6, context=SSL_CTX) as response:
            data = json.loads(response.read().decode())
            movies = data.get('data', {}).get('movies', [])
            if movies:
                for movie in movies:
                    m_title = movie.get('title_long', movie.get('title', ''))
                    for torrent in movie.get('torrents', []):
                        h = torrent.get('hash', '')
                        if not h:
                            continue
                        quality = torrent.get('quality', '')
                        full_title = f"{m_title} [{quality}] [YTS]"
                        seeds = int(torrent.get('seeds', 0))
                        leechs = int(torrent.get('peers', 0))
                        size = torrent.get('size', 'Unknown')
                        bytes_size = torrent.get('size_bytes', 0)
                        magnet = f"magnet:?xt=urn:btih:{h}&dn={urllib.parse.quote(full_title)}&tr=udp%3A%2F%2Fopen.demonii.com%3A1337%2Fannounce&tr=udp%3A%2F%2Ftracker.clearinghouse.gq%3A2710%2Fannounce"
                        results.append({
                            "hash": h.lower(),
                            "title": full_title,
                            "seeders": seeds,
                            "leechers": leechs,
                            "size": size,
                            "raw_bytes": bytes_size,
                            "provider": "YTS Network",
                            "magnet": magnet
                        })
    except Exception:
        pass
    return results

def query_solidtorrents(query):
    results = []
    try:
        url = f"https://solidtorrents.to/api/v1/search?q={urllib.parse.quote(query)}"
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=6, context=SSL_CTX) as response:
            data = json.loads(response.read().decode())
            items = data.get('results', [])
            for item in items:
                magnet = item.get('magnet', '')
                if not magnet:
                    continue
                match = re.search(r'urn:btih:([a-fA-F0-9]+)', magnet)
                h = match.group(1).lower() if match else item.get('title', '')
                seeds = int(item.get('swarm', {}).get('seeders', 0))
                leechs = int(item.get('swarm', {}).get('leechers', 0))
                raw_sz = item.get('size', 0)
                results.append({
                    "hash": h,
                    "title": item.get('title', 'Unknown'),
                    "seeders": seeds,
                    "leechers": leechs,
                    "size": format_bytes(raw_sz),
                    "raw_bytes": raw_sz,
                    "provider": "SolidTorrents",
                    "magnet": magnet
                })
    except Exception:
        pass
    return results

# ==============================================================================
# AGGREGATOR & SWARM SCORING
# ==============================================================================

def compute_score(item):
    seeds = item['seeders']
    leechs = item['leechers']
    score = (seeds * 3.5) + (leechs * 0.8)
    if seeds == 0:
        score -= 500
    if item['provider'] == 'YTS Network':
        score += 75
    elif item['provider'] == 'ThePirateBay':
        score += 30
    return max(0, round(score, 1))

def aggregate_search(query):
    providers = [query_piratebay, query_yts, query_solidtorrents]
    raw_results = []
    with ThreadPoolExecutor(max_workers=5) as executor:
        futures = [executor.submit(p, query) for p in providers]
        for future in as_completed(futures):
            raw_results.extend(future.result())
            
    seen_hashes = set()
    deduped = []
    for item in raw_results:
        key = item['hash'] if item['hash'] else item['title'].lower()
        if key not in seen_hashes:
            seen_hashes.add(key)
            item['score'] = compute_score(item)
            deduped.append(item)
            
    deduped.sort(key=lambda x: x['score'], reverse=True)
    return deduped

# ==============================================================================
# FASTAPI ENGINE & PREMIUM WEB UI
# ==============================================================================

app = FastAPI(title="TorrentFinder Engine", version="3.0")

HTML_FRONTEND = """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>TorrentFinder // Universal Swarm Intelligence</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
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

        * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Roboto', 'YouTube Sans', sans-serif; }
        body { background: var(--bg); color: var(--text); min-height: 100vh; overflow-x: hidden; position: relative; }

        .container { max-width: 1150px; margin: 0 auto; padding: 2rem 1.5rem; position: relative; z-index: 10; }

        /* Header Navigation */
        header { display: flex; justify-content: space-between; align-items: center; padding-bottom: 2rem; border-bottom: 1px solid var(--border); }
        .brand { display: flex; align-items: center; gap: 12px; cursor: pointer; text-decoration: none; }
        .logo-icon {
            width: 34px; height: 34px; background: var(--youtube-red); border-radius: 8px; display: flex; align-items: center; justify-content: center;
            font-size: 1.3rem; color: #fff; font-weight: 800;
        }
        .logo-text { font-family: 'YouTube Sans', 'Roboto', sans-serif; font-size: 1.4rem; font-weight: 700; color: var(--text); }

        .header-actions { display: flex; align-items: center; gap: 12px; }
        .nav-bar {
            display: flex; gap: 8px; padding: 10px 0; margin-bottom: 1.5rem;
            border-bottom: 1px solid var(--border);
        }
        .nav-btn2 {
            display: inline-flex; align-items: center; gap: 6px;
            padding: 8px 14px; border-radius: var(--radius-sm);
            border: 1px solid var(--border); background: var(--surface2);
            color: var(--text); font-size: 0.9rem; font-weight: 500;
            cursor: pointer; font-family: inherit; text-decoration: none;
            transition: all .15s;
        }
        .nav-btn2:hover { background: var(--border); border-color: var(--youtube-red); color: var(--youtube-red); }
        .nav-btn2.active { background: var(--youtube-red); color: #fff; border-color: var(--youtube-red); }
        .link-btn {
            background: var(--surface2); border: 1px solid var(--border); color: var(--text);
            padding: 8px 14px; border-radius: var(--radius-sm); font-size: 0.85rem; font-weight: 500;
            cursor: pointer; font-family: inherit; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;
        }
        .link-btn:hover { background: var(--border); }

        /* Hero Landing */
        .hero { text-align: center; margin: 2rem 0 3rem; }
        .hero-pill {
            display: inline-flex; align-items: center; gap: 8px; padding: 6px 16px; border-radius: 20px;
            background: rgba(255,0,0,.08); border: 1px solid rgba(255,0,0,.18);
            color: var(--youtube-red); font-size: 0.85rem; font-weight: 600; font-family: 'JetBrains Mono', monospace; margin-bottom: 1rem;
        }
        .hero h1 { font-size: 3rem; font-weight: 800; letter-spacing: -1px; line-height: 1.1; margin-bottom: 1rem; color: var(--text); }
        .hero h1 span { color: var(--youtube-red); }
        .hero p { color: var(--text2); font-size: 1.1rem; max-width: 620px; margin: 0 auto; line-height: 1.6; }

        /* Quick Search Tags */
        .quick-tags { display: flex; justify-content: center; gap: 8px; margin-top: 1.5rem; flex-wrap: wrap; }
        .tag-pill {
            background: var(--surface2); border: 1px solid var(--border); padding: 6px 14px; border-radius: 20px;
            font-size: 0.85rem; color: var(--text2); cursor: pointer; transition: all 0.2s; font-family: inherit;
        }
        .tag-pill:hover { border-color: var(--youtube-red); color: var(--youtube-red); background: var(--surface); }

        /* Search Console */
        .search-box {
            display: flex; gap: 8px; background: var(--surface); border: 1px solid var(--border);
            padding: 6px; border-radius: var(--radius-sm); max-width: 820px; margin: 2rem auto;
        }
        .search-box:focus-within { border-color: var(--youtube-red); box-shadow: 0 0 0 3px rgba(255,0,0,.12); }
        .search-box input {
            flex: 1; background: transparent; border: none; outline: none; padding: 12px 20px;
            color: var(--text); font-size: 1rem; font-weight: 500;
        }
        .search-box input::placeholder { color: var(--text2); }

        .btn {
            border: none; outline: none; padding: 10px 22px; border-radius: var(--radius-sm); font-weight: 600;
            font-size: 0.9rem; cursor: pointer; transition: all 0.15s; display: inline-flex; align-items: center; gap: 6px;
            font-family: inherit;
        }
        .btn-primary { background: var(--youtube-red); color: #fff; }
        .btn-primary:hover { background: var(--youtube-red-hover); }
        .btn-instant { background: var(--surface2); color: var(--text); border: 1px solid var(--border); }
        .btn-instant:hover { background: var(--border); }

        /* Filter Controls */
        .controls-bar { display: none; justify-content: space-between; align-items: center; margin: 2rem 0 1rem; padding: 0 4px; }
        .results-count { font-family: 'JetBrains Mono', monospace; color: var(--text2); font-size: 0.85rem; }

        .filter-tabs { display: flex; gap: 6px; background: var(--surface2); padding: 4px; border-radius: var(--radius-sm); border: 1px solid var(--border); }
        .filter-tab {
            padding: 6px 14px; border-radius: var(--radius-sm); font-size: 0.85rem; font-weight: 600; color: var(--text2);
            cursor: pointer; transition: all 0.2s; border: none; background: transparent; font-family: inherit;
        }
        .filter-tab.active { background: var(--youtube-red); color: #fff; }

        /* Result Cards */
        .results-list { display: flex; flex-direction: column; gap: 12px; }
        .card {
            background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px 22px;
            display: grid; grid-template-columns: 1fr auto; gap: 20px; align-items: center;
            transition: all 0.2s ease; position: relative; overflow: hidden;
        }
        .card::before {
            content: ''; position: absolute; top: 0; left: 0; width: 4px; height: 100%;
            background: var(--youtube-red); opacity: 0; transition: opacity 0.2s;
        }
        .card:hover { border-color: var(--youtube-red); transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
        .card:hover::before { opacity: 1; }

        .card-info { display: flex; flex-direction: column; gap: 8px; }
        .card-title { font-size: 1.05rem; font-weight: 700; color: var(--text); line-height: 1.4; word-break: break-word; }

        .card-meta { display: flex; align-items: center; gap: 10px; font-size: 0.82rem; color: var(--text2); font-family: 'JetBrains Mono', monospace; flex-wrap: wrap; }
        .badge { padding: 3px 10px; border-radius: 20px; font-weight: 600; font-size: 0.75rem; background: var(--surface2); border: 1px solid var(--border); }
        .seeds { color: var(--youtube-red-hover); font-weight: 700; display: inline-flex; align-items: center; gap: 4px; }
        .leechs { color: #cc0000; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; }
        .score-pill { color: var(--youtube-red-hover); font-weight: 700; background: rgba(255,0,0,.1); border-color: rgba(255,0,0,.2); }

        .card-actions { display: flex; gap: 8px; }
        .btn-copy { background: var(--surface2); color: var(--text); border: 1px solid var(--border); font-family: 'JetBrains Mono', monospace; font-size: 0.85rem; padding: 8px 16px; border-radius: var(--radius-sm); cursor: pointer; transition: all 0.2s; }
        .btn-copy:hover { background: var(--border); border-color: var(--youtube-red); color: var(--youtube-red); }
        .btn-launch { background: var(--youtube-red); color: #fff; text-decoration: none; padding: 8px 18px; border-radius: var(--radius-sm); font-weight: 700; font-size: 0.85rem; display: inline-flex; align-items: center; gap: 6px; }
        .btn-launch:hover { background: var(--youtube-red-hover); }

        /* Loader */
        .loader { display: none; margin: 4rem auto; text-align: center; }
        .spinner { width: 44px; height: 44px; border: 4px solid var(--border); border-top-color: var(--youtube-red); border-radius: 50%; animation: spin 0.8s infinite linear; margin: 0 auto 1rem; }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* Toast */
        .toast {
            position: fixed; bottom: 30px; right: 30px; background: var(--text); color: #fff; font-weight: 800;
            padding: 14px 28px; border-radius: var(--radius-sm); font-family: 'JetBrains Mono', monospace; display: none;
            box-shadow: 0 10px 30px rgba(0,0,0,0.12); z-index: 100;
        }

        @media (max-width: 768px) {
            .container { padding: 1rem; }
            .search-box { flex-direction: column; gap: 8px; }
            .card { grid-template-columns: 1fr; }
            .card-actions { width: 100%; justify-content: space-between; }
        }
    </style>
</head>
<body>
    <div class="container">
        <header>
            <div class="brand">
                <div class="logo-icon">⚡</div>
                <div class="logo-text">TorrentFinder v3.0</div>
            </div>
            <div class="header-badges">
                <a href="/docs" target="_blank" class="status-badge" style="text-decoration: none; color: var(--primary);">📖 API DOCS</a>
                <div class="status-badge"><div class="dot"></div> FASTAPI ACTIVE</div>
            </div>
        </header>

        <nav class="nav-bar">
            <a href="http://localhost:9532/" class="nav-btn2">🏠 Home</a>
            <a href="http://localhost:5555/" class="nav-btn2">🎬 Cinema</a>
            <a href="http://localhost:8765/" class="nav-btn2 active">🔍 Finder</a>
        </nav>

        <section class="hero">
            <div class="hero-pill">✨ MULTI-NODE SWARM AGGREGATOR</div>
            <h1>Universal <span>Torrent Intelligence</span></h1>
            <p>Real-time decentralized indexing across piratebay, yts, and solidtorrents. Instant magnet extraction powered by FastAPI.</p>
            
            <div class="quick-tags">
                <span class="tag-pill" onclick="setQuery('beverly hills ninja')">🎬 Beverly Hills Ninja</span>
                <span class="tag-pill" onclick="setQuery('ubuntu 24.04 desktop iso')">🐧 Ubuntu 24.04 ISO</span>
                <span class="tag-pill" onclick="setQuery('arch linux iso')">⚡ Arch Linux</span>
                <span class="tag-pill" onclick="setQuery('blender 4.0')">🎨 Blender 4.0</span>
            </div>
        </section>

        <div class="search-box">
            <input type="text" id="query" placeholder="Search movies, games, software, ISOs... (Press '/' to focus)" autofocus onkeydown="if(event.key==='Enter') doSearch()">
            <button class="btn btn-instant" onclick="doBestMagnet()" title="Extract highest-seeded magnet instantly">⚡ Best Magnet</button>
            <button class="btn btn-primary" onclick="doSearch()">Deep Search</button>
        </div>

        <div class="loader" id="loader">
            <div class="spinner"></div>
            <p style="color: var(--text-dim); font-family: 'JetBrains Mono', monospace;">Querying multi-node swarm network...</p>
        </div>

        <div class="controls-bar" id="controls-bar">
            <div class="results-count" id="results-count">0 RESULTS INDEXED</div>
            <div class="filter-tabs">
                <button class="filter-tab active" onclick="sortResults('score')">Best Match</button>
                <button class="filter-tab" onclick="sortResults('seeders')">Most Seeders</button>
                <button class="filter-tab" onclick="sortResults('size')">Smallest Size</button>
            </div>
        </div>

        <div class="results-list" id="results-list"></div>
    </div>

    <div class="toast" id="toast">MAGNET COPIED TO CLIPBOARD!</div>

    <script>
        let currentResults = [];

        // Focus search bar on '/' key
        document.addEventListener('keydown', (e) => {
            if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
                e.preventDefault();
                document.getElementById('query').focus();
            }
        });

        function setQuery(q) {
            document.getElementById('query').value = q;
            doSearch();
        }

        async function doSearch() {
            const q = document.getElementById('query').value.trim();
            if(!q) return;

            document.getElementById('loader').style.display = 'block';
            document.getElementById('results-list').innerHTML = '';
            document.getElementById('controls-bar').style.display = 'none';

            try {
                const res = await fetch('/api/search?q=' + encodeURIComponent(q));
                currentResults = await res.json();
                renderResults(currentResults);
            } catch(e) {
                alert('Search failed: ' + e);
            } finally {
                document.getElementById('loader').style.display = 'none';
            }
        }

        async function doBestMagnet() {
            const q = document.getElementById('query').value.trim();
            if(!q) return alert('Enter a search query first!');

            document.getElementById('loader').style.display = 'block';
            try {
                const res = await fetch('/api/best?q=' + encodeURIComponent(q));
                const data = await res.json();
                if(data && data.magnet) {
                    copyToClipboard(data.magnet);
                    showToast('⚡ BEST MAGNET GRABBED! (' + data.seeders + ' SEEDERS)');
                    currentResults = [data];
                    renderResults([data]);
                } else {
                    alert('No torrent found for query.');
                }
            } catch(e) {
                alert('Fetch failed.');
            } finally {
                document.getElementById('loader').style.display = 'none';
            }
        }

        function sortResults(type) {
            document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
            event.target.classList.add('active');

            if (type === 'seeders') {
                currentResults.sort((a,b) => b.seeders - a.seeders);
            } else if (type === 'score') {
                currentResults.sort((a,b) => b.score - a.score);
            } else if (type === 'size') {
                currentResults.sort((a,b) => (a.raw_bytes || 0) - (b.raw_bytes || 0));
            }
            renderResults(currentResults);
        }

        function renderResults(list) {
            const container = document.getElementById('results-list');
            container.innerHTML = '';
            document.getElementById('controls-bar').style.display = 'flex';
            document.getElementById('results-count').innerText = `${list.length} RESULTS INDEXED & RANKED BY SWARM HEALTH`;

            list.forEach(item => {
                const card = document.createElement('div');
                card.className = 'card';
                card.innerHTML = `
                    <div class="card-info">
                        <div class="card-title">${escapeHtml(item.title)}</div>
                        <div class="card-meta">
                            <span class="badge score-pill">HEALTH SCORE: ${item.score}</span>
                            <span class="seeds">🌱 ${item.seeders} seeds</span>
                            <span class="leechs">📥 ${item.leechers} leech</span>
                            <span class="badge">${item.size}</span>
                            <span class="badge" style="color: #c084fc;">${item.provider}</span>
                        </div>
                    </div>
                    <div class="card-actions">
                        <button class="btn btn-copy" onclick="copyToClipboard('${escapeHtml(item.magnet)}')">Copy Magnet</button>
                        <a href="${escapeHtml(item.magnet)}" class="btn btn-launch">Launch ⚡</a>
                    </div>
                `;
                container.appendChild(card);
            });
        }

        function copyToClipboard(text) {
            navigator.clipboard.writeText(text);
            showToast('MAGNET COPIED TO CLIPBOARD!');
        }

        function showToast(msg) {
            const t = document.getElementById('toast');
            t.innerText = msg;
            t.style.display = 'block';
            setTimeout(() => { t.style.display = 'none'; }, 3000);
        }

        function escapeHtml(str) {
            return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
        }
    </script>
</body>
</html>
"""

@app.get("/", response_class=HTMLResponse)
def index():
    return HTML_FRONTEND

@app.get("/api/search")
def api_search(q: str = Query("", description="Search term")):
    return aggregate_search(q) if q else []

@app.get("/api/best")
def api_best(q: str = Query("", description="Search term")):
    results = aggregate_search(q) if q else []
    return results[0] if results else {}

# ==============================================================================
# MAIN ENTRYPOINT
# ==============================================================================

def main():
    parser = argparse.ArgumentParser(description="⚡ TorrentFinder Engine v3.0")
    parser.add_argument("--cli", type=str, help="Search query in CLI terminal mode")
    parser.add_argument("--best", type=str, help="Output ONLY raw magnet URI to stdout")
    parser.add_argument("--port", type=int, default=8765, help="Web UI Port (Default: 8765)")
    args = parser.parse_args()

    # CLI Single Magnet Mode
    if args.best:
        results = aggregate_search(args.best)
        if results:
            print(results[0]['magnet'])
        else:
            sys.exit(1)
        return

    # CLI Terminal Mode
    if args.cli:
        print(f"\n⚡ TorrentFinder // Querying swarm for: '{args.cli}'...\n")
        results = aggregate_search(args.cli)
        if not results:
            print("❌ No torrent results found.")
            return

        print(f"{'RANK':<5} {'SEEDS':<7} {'LEECH':<7} {'SIZE':<10} {'PROVIDER':<15} {'TITLE'}")
        print("=" * 90)
        for idx, item in enumerate(results[:15], 1):
            title = item['title'][:40] + "..." if len(item['title']) > 40 else item['title']
            print(f"{idx:<5} {item['seeders']:<7} {item['leechers']:<7} {item['size']:<10} {item['provider']:<15} {title}")

        print("\n🏆 BEST MAGNET LINK:")
        print(results[0]['magnet'])
        print("\n")
        return

    # Web UI Mode
    port = find_available_port(start_port=args.port)
    url = f"http://127.0.0.1:{port}"

    print(f"\n==========================================================")
    print(f" ⚡ TorrentFinder v3.0 // Universal Swarm Intelligence")
    print(f" 🌐 Web UI:  {url}")
    print(f" 📖 API Docs: {url}/docs")
    print(f"==========================================================\n")

    webbrowser.open(url)
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")

if __name__ == "__main__":
    main()
