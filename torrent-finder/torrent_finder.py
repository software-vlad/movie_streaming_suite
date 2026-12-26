#!/usr/bin/env python3
"""
==============================================================================
⚡ TorrentFinder v4.0 - Universal Swarm Intelligence
==============================================================================
- Backend: FastAPI + Uvicorn High-Speed Async Engine
- Multi-Node Parallel Aggregator: PirateBay, Bitsearch, Torrentio (IMDB-aware, dozens of sources)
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
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
import time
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


# ── Torrentio (IMDB-addressed, aggregates dozens of public trackers) ──────────

CINEMETA_BASE = "https://v3-cinemeta.strem.io"
TORRENTIO_BASE = "https://torrentio.strem.fun"
BITSEARCH_URL = "https://bitsearch.eu/api/v1/search"
DEFAULT_TRACKERS = [
    "udp://tracker.opentrackr.org:1337/announce",
    "udp://tracker.openbittorrent.com:80/announce",
    "udp://tracker.coppersurfer.tk:6969/announce",
    "udp://open.demonii.com:1337/announce",
]


def _http_json(url, timeout=10, attempts=2):
    last_error = None
    for attempt in range(attempts):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as response:
                return json.loads(response.read().decode("utf-8", "replace"))
        except Exception as err:  # transient DNS/socket hiccups happen with public trackers
            last_error = err
            if attempt + 1 < attempts:
                time.sleep(0.3)
    raise last_error


def _size_to_bytes(text):
    m = re.search(r'([\d.]+)\s*(TB|GB|MB|KB|B)\b', text or '', re.I)
    if not m:
        return 0
    mult = {'B': 1, 'KB': 1024, 'MB': 1024 ** 2, 'GB': 1024 ** 3, 'TB': 1024 ** 4}[m.group(2).upper()]
    try:
        return int(float(m.group(1)) * mult)
    except ValueError:
        return 0


def _url_quote(text):
    return urllib.parse.quote(str(text or ''), safe='')


def _magnet(h, title, trackers=None):
    trs = [_url_quote(t) for t in (trackers or DEFAULT_TRACKERS)[:8]]
    return f"magnet:?xt=urn:btih:{h}&dn={_url_quote(title)}&tr=" + "&tr=".join(trs)


_imdb_cache = {}


def resolve_imdb(query):
    """Ask Cinemeta (the same movie database the Gallery uses) for the best IMDB match."""
    key = (query or '').strip().lower()
    if not key:
        return None
    if key in _imdb_cache:
        return _imdb_cache[key]
    imdb = None
    try:
        data = _http_json(f"{CINEMETA_BASE}/catalog/movie/top/search={_url_quote(query)}.json", timeout=8)
        for meta in data.get('metas', []):
            candidate = meta.get('imdb_id') or ''
            if re.match(r'^tt\d{6,10}$', candidate):
                imdb = candidate
                break
    except Exception:
        pass
    if imdb:
        _imdb_cache[key] = imdb
    return imdb


def query_torrentio(imdb_id):
    """Torrentio returns ready-ranked torrents for an IMDB id from many public sources."""
    results = []
    if not imdb_id or not re.match(r'^tt\d{6,10}$', str(imdb_id)):
        return results
    try:
        data = _http_json(f"{TORRENTIO_BASE}/stream/movie/{imdb_id}.json", timeout=12)
        for stream in data.get('streams', []):
            h = str(stream.get('infoHash') or '').lower()
            if not re.match(r'^[a-f0-9]{40}$', h):
                continue
            raw_title = stream.get('title') or ''
            fname = (stream.get('behaviorHints') or {}).get('filename') or ''
            first_line = raw_title.split('\n', 1)[0].strip()
            title = fname or first_line or 'Unknown'
            m_seed = re.search(r'👤\s*([\d,]+)', raw_title)
            seeds = int(m_seed.group(1).replace(',', '')) if m_seed else 0
            m_size = re.search(r'💾\s*([^⚙\n]+)', raw_title)
            size_txt = m_size.group(1).strip() if m_size else ''
            raw_bytes = _size_to_bytes(size_txt) if size_txt else 0
            m_src = re.search(r'⚙️\s*([^\n|]+)', raw_title)
            source = m_src.group(1).strip() if m_src else 'Torrentio'
            trackers = [src[len('tracker:'):] for src in (stream.get('sources') or []) if str(src).startswith('tracker:')]
            results.append({
                "hash": h,
                "title": title,
                "seeders": seeds,
                "leechers": 0,
                "size": size_txt or format_bytes(raw_bytes),
                "raw_bytes": raw_bytes,
                "provider": source or 'Torrentio',
                "magnet": _magnet(h, title, trackers or DEFAULT_TRACKERS),
            })
    except Exception:
        pass
    return results


def query_torrentio_by_name(query):
    return query_torrentio(resolve_imdb(query))


def query_bitsearch(query):
    """Bitsearch (the engine SolidTorrents now redirects to) as a plain-text fallback."""
    results = []
    try:
        data = _http_json(f"{BITSEARCH_URL}?q={_url_quote(query)}", timeout=8)
        for item in data.get('results', []):
            h = str(item.get('infohash') or '').lower()
            if not re.match(r'^[a-f0-9]{40}$', h):
                continue
            title = item.get('title') or 'Unknown'
            raw_sz = int(item.get('size') or 0)
            results.append({
                "hash": h,
                "title": title,
                "seeders": int(item.get('seeders') or 0),
                "leechers": int(item.get('leechers') or 0),
                "size": format_bytes(raw_sz),
                "raw_bytes": raw_sz,
                "provider": "Bitsearch",
                "magnet": _magnet(h, title),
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


_search_cache = {}
_search_lock = __import__("threading").Lock()
SEARCH_CACHE_TTL = 300
SEARCH_RESULT_LIMIT = 150


def aggregate_search(query, imdb=None):
    query = (query or '').strip()
    imdb = (imdb or '').strip().lower()
    if not imdb or not re.match(r'^tt\d{6,10}$', imdb):
        imdb = None
    if not query and not imdb:
        return []

    cache_key = (query.lower(), imdb or '')
    now = time.time()
    with _search_lock:
        hit = _search_cache.get(cache_key)
        if hit and now - hit[0] < SEARCH_CACHE_TTL:
            return hit[1]

    providers = [
        lambda: query_piratebay(query),
        lambda: query_bitsearch(query),
        lambda: query_torrentio(imdb) if imdb else query_torrentio_by_name(query),
    ]
    raw_results = []
    with ThreadPoolExecutor(max_workers=5) as executor:
        futures = [executor.submit(p) for p in providers]
        for future in as_completed(futures):
            try:
                raw_results.extend(future.result() or [])
            except Exception:
                pass

    # De-duplicate by info hash, keeping the healthiest copy of each release.
    by_key = {}
    for item in raw_results:
        key = item['hash'] if item.get('hash') else (item.get('title') or '').lower()
        if not key:
            continue
        item['score'] = compute_score(item)
        prev = by_key.get(key)
        if prev is None or item['score'] > prev['score']:
            by_key[key] = item

    deduped = sorted(by_key.values(), key=lambda x: x['score'], reverse=True)[:SEARCH_RESULT_LIMIT]
    if deduped:
        with _search_lock:
            _search_cache[cache_key] = (now, deduped)
            if len(_search_cache) > 120:
                cutoff = now - SEARCH_CACHE_TTL
                for k in [k for k, v in _search_cache.items() if v[0] < cutoff]:
                    _search_cache.pop(k, None)
    return deduped


# ==============================================================================
# FASTAPI ENGINE & WEB UI
# ==============================================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SHARED_DIR = os.path.normpath(os.path.join(BASE_DIR, "..", "shared"))
FINDER_HTML = os.path.join(BASE_DIR, "finder.html")

app = FastAPI(title="TorrentFinder Engine", version="4.2")

if os.path.isdir(SHARED_DIR):
    app.mount("/shared", StaticFiles(directory=SHARED_DIR), name="shared")


@app.get("/", response_class=HTMLResponse)
def index():
    return FileResponse(FINDER_HTML, headers={"Cache-Control": "no-cache"})


@app.get("/favicon.svg")
@app.get("/favicon.ico")
def favicon():
    icon = os.path.join(SHARED_DIR, "favicon.svg")
    if os.path.isfile(icon):
        return FileResponse(icon, media_type="image/svg+xml")
    return JSONResponse({"error": "No favicon"}, status_code=404)


@app.get("/api/health")
def api_health():
    return {"ok": True, "service": "torrentfinder", "version": "4.2"}


IMDB_RE = re.compile(r'^tt\d{6,10}$')


def _clean_imdb(imdb):
    imdb = (imdb or '').strip().lower()
    return imdb if IMDB_RE.match(imdb) else None


@app.get("/api/search")
def api_search(q: str = Query("", description="Search term"), imdb: str = Query("", description="Optional IMDB id (tt…) for exact matching")):
    imdb = _clean_imdb(imdb)
    return aggregate_search(q, imdb) if (q.strip() or imdb) else []


@app.get("/api/best")
def api_best(q: str = Query("", description="Search term"), imdb: str = Query("", description="Optional IMDB id (tt…)")):
    imdb = _clean_imdb(imdb)
    results = aggregate_search(q, imdb) if (q.strip() or imdb) else []
    return results[0] if results else {}


POPULAR_TITLES = [
    "the matrix", "inception", "interstellar", "the dark knight", "pulp fiction",
    "the godfather", "fight club", "forrest gump", "titanic", "avatar",
    "star wars", "the lion king", "shrek", "jurassic park", "terminator 2",
    "aliens", "die hard", "goodfellas", "the shawshank redemption", "gladiator"
]

_browse_cache = {"at": 0.0, "limit": 0, "items": []}
_browse_lock = __import__("threading").Lock()


def _browse_pick(per_title, limit):
    """Interleave results from each title in popularity order, de-duplicated by base title."""
    picked, seen = [], set()
    for items in per_title:
        for item in items:
            base = item["title"].split(" [")[0]
            if base in seen:
                continue
            seen.add(base)
            picked.append({
                "title": base,
                "full_title": item["title"],
                "hash": item["hash"],
                "magnet": item["magnet"],
                "seeders": item["seeders"],
                "leechers": item.get("leechers", 0),
                "score": item.get("score", 0),
                "provider": item["provider"],
                "size": item["size"],
            })
            if len(picked) >= limit:
                return picked
        if len(picked) >= limit:
            break
    return picked


@app.get("/api/browse")
def api_browse(limit: int = Query(20, description="Number of movies")):
    limit = max(1, min(int(limit or 20), len(POPULAR_TITLES)))
    now = time.time()
    with _browse_lock:
        if _browse_cache["items"] and _browse_cache["limit"] >= limit and now - _browse_cache["at"] < 600:
            return _browse_cache["items"][:limit]

    popular = POPULAR_TITLES[:max(limit, 12)]
    order = {title: idx for idx, title in enumerate(popular)}
    collected = {}
    with ThreadPoolExecutor(max_workers=6) as executor:
        futures = {executor.submit(aggregate_search, q): q for q in popular}
        for future in as_completed(futures):
            q = futures[future]
            try:
                collected[q] = future.result()
            except Exception:
                collected[q] = []

    per_title = [collected.get(q, []) for q in sorted(popular, key=lambda x: order[x])]
    results = _browse_pick(per_title, limit)
    if results:
        with _browse_lock:
            _browse_cache.update({"at": now, "limit": limit, "items": results})
    return results


# ==============================================================================
# MAIN ENTRYPOINT
# ==============================================================================

def main():
    parser = argparse.ArgumentParser(description="⚡ TorrentFinder Engine v4.0")
    parser.add_argument("--cli", type=str, help="Search query in CLI terminal mode")
    parser.add_argument("--best", type=str, help="Output ONLY raw magnet URI to stdout")
    parser.add_argument("--port", type=int, default=8765, help="Web UI Port (Default: 8765)")
    parser.add_argument("--no-browser", action="store_true", help="Do not open the browser on startup")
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
    print(f" ⚡ TorrentFinder v4.1 // Universal Swarm Intelligence")
    print(f" 🌐 Web UI:  {url}")
    print(f" 📖 API Docs: {url}/docs")
    print(f"==========================================================\n")

    if not args.no_browser:
        webbrowser.open(url)
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


if __name__ == "__main__":
    main()
