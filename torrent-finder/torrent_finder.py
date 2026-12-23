#!/usr/bin/env python3
"""
==============================================================================
⚡ TorrentFinder v4.0 - Universal Swarm Intelligence
==============================================================================
- Backend: FastAPI + Uvicorn High-Speed Async Engine
- Multi-Node Parallel Aggregator: PirateBay, YTS, SolidTorrents
- Intelligent Swarm Health Scoring Algorithm
- Premium landing page & Web UI — shared theme system with hub & cinema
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
# SHARED THEME CSS (identical variables to hub + cinema)
# ==============================================================================

THEME_CSS = """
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

.nav-actions { display: flex; align-items: center; gap: 14px; }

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
    font-size: 1.1rem;
}

.nav-btn:hover { background: rgba(0,0,0,0.05); }
.nav-btn.red { color: var(--accent); background: var(--accent-faint); border: 1px solid var(--accent-border); border-radius: 50%; padding: 6px; }
.nav-btn.red:hover { background: rgba(255,0,0,0.14); }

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
   MAIN / HERO
   ════════════════════════════════════════════════════════════════════════════ */
main {
    max-width: 1536px;
    margin: 0 auto;
    padding: 32px 24px;
}

.hero {
    text-align: center;
    margin: 2rem 0 3rem;
}

.hero-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 16px;
    border-radius: 20px;
    background: var(--accent-faint);
    border: 1px solid var(--accent-border);
    color: var(--accent-hover);
    font-size: 0.85rem;
    font-weight: 600;
    font-family: var(--FONT-MONO);
    margin-bottom: 1rem;
}

.hero h1 {
    font-size: 3rem;
    font-weight: 800;
    letter-spacing: -1px;
    line-height: 1.1;
    margin-bottom: 1rem;
    color: var(--text);
}

.hero h1 span { color: var(--accent); }

.hero p {
    color: var(--text2);
    font-size: 1.1rem;
    max-width: 620px;
    margin: 0 auto;
    line-height: 1.6;
}

.quick-tags {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-top: 1.5rem;
    flex-wrap: wrap;
}

.tag-pill {
    background: var(--surface2);
    border: 1px solid var(--border);
    padding: 6px 14px;
    border-radius: 20px;
    font-size: 0.85rem;
    color: var(--text2);
    cursor: pointer;
    transition: all 0.2s;
    font-family: inherit;
}

.tag-pill:hover { border-color: var(--accent); color: var(--accent-hover); background: var(--surface); }

/* Search Console */
.search-box {
    display: flex;
    gap: 8px;
    background: var(--surface);
    border: 1px solid var(--border);
    padding: 6px;
    border-radius: var(--RADIUS-SM);
    max-width: 820px;
    margin: 2rem auto;
}

.search-box:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(255,0,0,0.12); }

.search-box input {
    flex: 1;
    background: transparent;
    border: none;
    outline: none;
    padding: 12px 20px;
    color: var(--text);
    font-size: 1rem;
    font-weight: 500;
}

.search-box input::placeholder { color: var(--text2); }

.btn {
    border: none;
    outline: none;
    padding: 10px 22px;
    border-radius: var(--RADIUS-SM);
    font-weight: 600;
    font-size: 0.9rem;
    cursor: pointer;
    transition: all 0.15s;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-family: inherit;
}

.btn-primary { background: var(--accent); color: #fff; box-shadow: 0 0 14px rgba(255,0,0,0.25); }
.btn-primary:hover { background: var(--accent-hover); }
.btn-instant { background: var(--surface2); color: var(--text); border: 1px solid var(--border); }
.btn-instant:hover { background: var(--border); }

/* Filter Controls */
.controls-bar {
    display: none;
    justify-content: space-between;
    align-items: center;
    margin: 2rem 0 1rem;
    padding: 0 4px;
}

.results-count {
    font-family: var(--FONT-MONO);
    color: var(--text2);
    font-size: 0.85rem;
}

.filter-tabs {
    display: flex;
    gap: 6px;
    background: var(--surface2);
    padding: 4px;
    border-radius: var(--RADIUS-SM);
    border: 1px solid var(--border);
}

.filter-tab {
    padding: 6px 14px;
    border-radius: var(--RADIUS-SM);
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text2);
    cursor: pointer;
    transition: all 0.2s;
    border: none;
    background: transparent;
    font-family: inherit;
}

.filter-tab.active { background: var(--accent); color: #fff; }

/* Browse Grid */
.browse-grid { display: none; }

.browse-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--RADIUS);
    overflow: hidden;
    transition: all 0.2s ease;
}
.browse-card:hover { border-color: var(--accent); transform: translateY(-2px); }

.browse-poster { width: 100%; height: 300px; background: var(--surface2); overflow: hidden; }
.browse-poster img { width: 100%; height: 100%; object-fit: cover; }

.browse-title { font-size: 1.2rem; font-weight: 700; padding: 14px 18px 4px; }
.browse-meta { font-size: 1rem; color: var(--text2); padding: 0 18px 14px; }
.browse-card .btn { margin: 0 18px 18px; width: calc(100% - 36px); }

/* Result Cards */
.results-list { display: flex; flex-direction: column; gap: 12px; }

.card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--RADIUS);
    padding: 18px 22px;
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 20px;
    align-items: center;
    transition: all 0.2s ease;
    position: relative;
    overflow: hidden;
}

.card::before {
    content: '';
    position: absolute;
    top: 0; left: 0;
    width: 4px; height: 100%;
    background: var(--accent);
    opacity: 0;
    transition: opacity 0.2s;
}

.card:hover { border-color: var(--accent); transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.06); }
.card:hover::before { opacity: 1; }

.card-info { display: flex; flex-direction: column; gap: 8px; }

.card-title {
    font-size: 1.05rem;
    font-weight: 700;
    color: var(--text);
    line-height: 1.4;
    word-break: break-word;
}

.card-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 0.82rem;
    color: var(--text2);
    font-family: var(--FONT-MONO);
    flex-wrap: wrap;
}

.badge {
    padding: 3px 10px;
    border-radius: 20px;
    font-weight: 600;
    font-size: 0.75rem;
    background: var(--surface2);
    border: 1px solid var(--border);
}

.seeds { color: var(--accent-hover); font-weight: 700; display: inline-flex; align-items: center; gap: 4px; }
.leechs { color: #cc0000; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; }
.score-pill { color: var(--accent-hover); font-weight: 700; background: var(--accent-faint); border-color: var(--accent-border); }

.card-actions { display: flex; gap: 8px; }

.btn-copy {
    background: var(--surface2);
    color: var(--text);
    border: 1px solid var(--border);
    font-family: var(--FONT-MONO);
    font-size: 0.85rem;
    padding: 8px 16px;
    border-radius: var(--RADIUS-SM);
    cursor: pointer;
    transition: all 0.2s;
}

.btn-copy:hover { background: var(--border); border-color: var(--accent); color: var(--accent-hover); }

.btn-launch {
    background: var(--accent);
    color: #fff;
    text-decoration: none;
    padding: 8px 18px;
    border-radius: var(--RADIUS-SM);
    font-weight: 700;
    font-size: 0.85rem;
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.btn-launch:hover { background: var(--accent-hover); }

/* Loader */
.loader {
    display: none;
    margin: 4rem auto;
    text-align: center;
}

.spinner {
    width: 44px;
    height: 44px;
    border: 4px solid var(--border);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.8s infinite linear;
    margin: 0 auto 1rem;
}

@keyframes spin { to { transform: rotate(360deg); } }

/* Toast */
.toast {
    position: fixed;
    bottom: 30px;
    right: 30px;
    background: var(--text);
    color: #fff;
    font-weight: 800;
    padding: 14px 28px;
    border-radius: var(--RADIUS-SM);
    font-family: var(--FONT-MONO);
    display: none;
    box-shadow: 0 10px 30px rgba(0,0,0,0.12);
    z-index: 100;
}

@media (max-width: 768px) {
    main { padding: 1rem; }
    .search-box { flex-direction: column; gap: 8px; }
    .card { grid-template-columns: 1fr; }
    .card-actions { width: 100%; justify-content: space-between; }
}
"""

# ==============================================================================
# FASTAPI ENGINE & WEB UI
# ==============================================================================

app = FastAPI(title="TorrentFinder Engine", version="4.0")

HTML_FRONTEND = f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>TorrentFinder // Universal Swarm Intelligence</title>
    <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&family=YouTube+Sans:wght@400;500;700&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
    <style>{THEME_CSS}</style>
</head>
<body>

<header>
    <div class="header-inner">
        <a href="/" class="logo">
            <div class="logo-img">⚡</div>
            <div class="logo-text">TorrentFinder v4.0</div>
        </a>
        <div class="search-wrap">
            <input type="text" placeholder="Search movies & torrents…">
            <button>Search</button>
        </div>
        <div class="nav-actions">
            <a href="http://localhost:9532/" class="nav-btn" title="Home">🏠</a>
            <a href="http://localhost:5555/" class="nav-btn" title="Grand Cinema">🎬</a>
            <a href="/" class="nav-btn red" title="Finder">🔍</a>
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
        <input type="text" id="query" placeholder="Search movies, games, software, ISOs… (Press '/' to focus)" autofocus onkeydown="if(event.key==='Enter') doSearch()">
        <button class="btn btn-instant" onclick="doBestMagnet()" title="Extract highest-seeded magnet instantly">⚡ Best Magnet</button>
        <button class="btn btn-primary" onclick="doSearch()">Deep Search</button>
        <button class="btn btn-ghost" onclick="doBrowse()">🎬 Browse Movies</button>
    </div>

    <div class="browse-grid" id="browse-grid"></div>

    <div class="loader" id="loader">
        <div class="spinner"></div>
        <p style="color: var(--text2); font-family: var(--FONT-MONO);">Querying multi-node swarm network…</p>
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
</main>

<div class="toast" id="toast">MAGNET COPIED TO CLIPBOARD!</div>

<script>
function setTheme(el, t) {{
    document.documentElement.setAttribute('data-theme', t);
    document.querySelectorAll('.theme-chip').forEach(c => {{
        c.classList.toggle('active', c === el);
    }});
    localStorage.setItem('finder-theme', t);
}}
(function() {{
    const saved = localStorage.getItem('finder-theme');
    if (saved) {{
        const chip = document.querySelector('.theme-chip[data-theme="' + saved + '"]');
        document.documentElement.setAttribute('data-theme', saved);
        if (chip) chip.classList.add('active');
    }}
}})();

let currentResults = [];

// Focus search bar on '/' key
document.addEventListener('keydown', (e) => {{
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {{
        e.preventDefault();
        document.getElementById('query').focus();
    }}
}});

function setQuery(q) {{
    document.getElementById('query').value = q;
    doSearch();
}}

async function doSearch() {{
    const q = document.getElementById('query').value.trim();
    if (!q) return;
    document.getElementById('loader').style.display = 'block';
    document.getElementById('results-list').innerHTML = '';
    document.getElementById('controls-bar').style.display = 'none';
    try {{
        const res = await fetch('/api/search?q=' + encodeURIComponent(q));
        currentResults = await res.json();
        renderResults(currentResults);
    }} catch (e) {{
        alert('Search failed: ' + e);
    }} finally {{
        document.getElementById('loader').style.display = 'none';
    }}
}}

async function doBestMagnet() {{
    const q = document.getElementById('query').value.trim();
    if (!q) return alert('Enter a search query first!');
    document.getElementById('loader').style.display = 'block';
    try {{
        const res = await fetch('/api/best?q=' + encodeURIComponent(q));
        const data = await res.json();
        if (data && data.magnet) {{
            copyToClipboard(data.magnet);
            showToast('⚡ BEST MAGNET GRABBED! (' + data.seeders + ' SEEDERS)');
            currentResults = [data];
            renderResults([data]);
        }} else {{
            alert('No torrent found for query.');
        }}
    }} catch (e) {{
        alert('Fetch failed.');
    }} finally {{
        document.getElementById('loader').style.display = 'none';
    }}
}}

function sortResults(type) {{
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');
    if (type === 'seeders') {{
        currentResults.sort((a,b) => b.seeders - a.seeders);
    }} else if (type === 'score') {{
        currentResults.sort((a,b) => b.score - a.score);
    }} else if (type === 'size') {{
        currentResults.sort((a,b) => (a.raw_bytes || 0) - (b.raw_bytes || 0));
    }}
    renderResults(currentResults);
}}

function renderResults(list) {{
    const container = document.getElementById('results-list');
    container.innerHTML = '';
    document.getElementById('controls-bar').style.display = 'flex';
    document.getElementById('results-count').innerText = list.length + ' RESULTS INDEXED & RANKED BY SWARM HEALTH';
    list.forEach(item => {{
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="card-info">
                <div class="card-title">${{escapeHtml(item.title)}}</div>
                <div class="card-meta">
                    <span class="badge score-pill">HEALTH SCORE: ${{item.score}}</span>
                    <span class="seeds">🌱 ${{item.seeders}} seeds</span>
                    <span class="leechs">📥 ${{item.leechers}} leech</span>
                    <span class="badge">${{item.size}}</span>
                    <span class="badge" style="color: var(--accent-hover);">${{item.provider}}</span>
                </div>
            </div>
            <div class="card-actions">
                <button class="btn btn-copy" onclick="copyToClipboard('${{escapeHtml(item.magnet)}}')">Copy Magnet</button>
                <a href="${{escapeHtml(item.magnet)}}" class="btn btn-launch">Launch ⚡</a>
            </div>
        `;
        container.appendChild(card);
    }});
}}

async function doBrowse() {{
    document.getElementById('loader').style.display = 'block';
    document.getElementById('results-list').innerHTML = '';
    document.getElementById('controls-bar').style.display = 'none';
    try {{
        const res = await fetch('/api/browse');
        const movies = await res.json();
        renderBrowse(movies);
    }} catch (e) {{
        alert('Browse failed: ' + e);
    }} finally {{
        document.getElementById('loader').style.display = 'none';
    }}
}}

function renderBrowse(movies) {{
    const container = document.getElementById('browse-grid');
    container.style.display = 'grid';
    container.style.gridTemplateColumns = 'repeat(auto-fill, minmax(240px, 1fr))';
    container.style.gap = '18px';
    container.style.margin = '24px 0';
    container.innerHTML = '';
    movies.forEach(m => {{
        const card = document.createElement('div');
        card.className = 'browse-card';
        const posterSrc = m.poster || '';
        const posterHtml = posterSrc
            ? '<img src="' + posterSrc + '" alt="' + m.title + '">'
            : '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:4rem;background:var(--surface2)">🎬</div>';
        card.innerHTML = '
            <div class="browse-poster">' + posterHtml + '</div>
            <div class="browse-title">' + m.title + '</div>
            <div class="browse-meta">' + m.seeders + ' seeds &bull; ' + m.size + '</div>
            <button class="btn btn-watch" onclick="addToCinema(' + escapeHtml(m.magnet) + ')">➕ Open in Cinema</button>
        ';
        container.appendChild(card);
    }};
}}

function addToCinema(magnet) {{
    fetch('http://localhost:5555/api/torrent', {{
        method: 'POST',
        headers: {{ 'Content-Type': 'application/json' }},
        body: JSON.stringify({{ magnetURI: magnet }})
    }}).then(() => {{
        showToast('⚡ Sent to Cinema!');
        window.open('http://localhost:5555/', '_blank');
    }}).catch(() => showToast('Cinema not reachable', 'error'));
}}

function copyToClipboard(text) {{
    navigator.clipboard.writeText(text);
    showToast('MAGNET COPIED TO CLIPBOARD!');
}}

function showToast(msg) {{
    const t = document.getElementById('toast');
    t.innerText = msg;
    t.style.display = 'block';
    setTimeout(() => {{ t.style.display = 'none'; }}, 3000);
}}

function escapeHtml(str) {{
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}}
</script>

</body>
</html>
"""


@app.get("/", response_class=HTMLResponse)
def index():
    from fastapi.responses import FileResponse
    return FileResponse('finder.html')


@app.get("/api/search")
def api_search(q: str = Query("", description="Search term")):
    return aggregate_search(q) if q else []


@app.get("/api/best")
def api_best(q: str = Query("", description="Search term")):
    results = aggregate_search(q) if q else []
    return results[0] if results else {}


@app.get("/api/browse")
def api_browse(limit: int = Query(20, description="Number of movies")):
    popular = [
        "the matrix", "inception", "interstellar", "the dark knight", "pulp fiction",
        "the godfather", "fight club", "forrest gump", "titanic", "avatar",
        "star wars", "the lion king", "shrek", "jurassic park", "terminator 2",
        "aliens", "die hard", "goodfellas", "the shawshank redemption", "gladiator"
    ]
    results = []
    seen = set()
    for q in popular:
        for item in aggregate_search(q):
            base = item["title"].split(" [")[0]
            if base in seen:
                continue
            seen.add(base)
            results.append({
                "title": base,
                "full_title": item["title"],
                "hash": item["hash"],
                "magnet": item["magnet"],
                "seeders": item["seeders"],
                "provider": item["provider"],
                "size": item["size"],
            })
            if len(results) >= limit:
                return results
        if len(results) >= limit:
            break
    return results


# ==============================================================================
# MAIN ENTRYPOINT
# ==============================================================================

def main():
    parser = argparse.ArgumentParser(description="⚡ TorrentFinder Engine v4.0")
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
    print(f" ⚡ TorrentFinder v4.0 // Universal Swarm Intelligence")
    print(f" 🌐 Web UI:  {url}")
    print(f" 📖 API Docs: {url}/docs")
    print(f"==========================================================\n")

    webbrowser.open(url)
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


if __name__ == "__main__":
    main()
