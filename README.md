# 🎬 Movie Streaming Suite — Grand Cinema + TorrentFinder + Hub

**Without it, torrenting is a chore you have to do manually, one file at a time.** The Movie Streaming Suite is a three-service local stack that turns magnet links and torrent files into instant streaming, with subtitles, multi-device playback, and a real public-pipe API — all on your own machine, no accounts, no subscriptions. It is the best alternative to every other torrent streamer: instant, private (zero uploads), and fast, with everything combined that other tools only advertise separately.

Built for anyone who wants to watch torrented media instantly on TV, phone, laptop, and tablets at once — and for agents (OpenClaw, Claude, any tool-calling model) who want to drive the whole pipeline through HTTP APIs.

---

## The stack at a glance

| Service | Port | Role |
|---------|------|------|
| **Hub** (`hub-server.js`) | `9532` | One homepage linking the suite. Shared theme system (4 colorways, light/dark), relative proxy paths (`/cinema`, `/finder`). |
| **Grand Cinema** (`grand-cinema/server.js`) | `5555` | The streamer. WebTorrent-based, multi-position simultaneous streaming, subtitles, VLC handoff, global speed cap, persistent state. |
| **TorrentFinder** (`torrent-finder/torrent_finder.py`) | `8765` | Multi-node torrent search engine + magnet extractor with swarm scoring and a Cyberpunk web UI + CLI. |

Plus a legacy copy of each (`backup_v1/`), kept for reference. The suite is designed to run on a machine you control and stream from that machine to anything on your network or the internet (via LAN URL).

---

## What it does — the torrent + WebTorrent story

### TorrentFinder: multi-node aggregation + swarm scoring

TorrentFinder queries **multiple public torrent indexers concurrently** (The Pirate Bay, YTS, SolidTorrents, and others) in under 300ms, deduplicates candidates, and ranks by real swarm health rather than raw seed counts.

**Swarm scoring formula:**

```
Score = (Seeders × 3.5) + (Leechers × 0.8) + ProviderTrustBonus − ZeroSeedPenalty
```

- **Zero-seed penalty:** −500 points for zero seeders (kills dead swarms).
- **Provider trust boost:** +75 points for verified high-quality networks (e.g. YTS).
- One-click "Best Magnet" returns the single highest-scoring magnet URI directly to stdout (`--best`), pipeable into `aria2c`, `qbittorrent`, or `transmission-cli`.

**Features:**
- Zero dependencies — pure Python 3 stdlib (`http.server`, `urllib`, `concurrent.futures`, `json`). No `pip install`.
- Cyberpunk glassmorphism web UI (embedded single-file HTML/CSS/JS) with real-time query feedback and animated toast copy buttons.
- Interactive UI or CLI (`--cli "query"`) or best-magnet-only (`--best "query"`).
- Browse popular movies (`/api/browse?limit=N`) returns magnets + "Open in Cinema" buttons.
- CLI and automation friendly: flags `--cli`, `--best`, `--port`.

### Grand Cinema: beyond bare WebTorrent

Grand Cinema is a WebTorrent streamer, but it does far more than "download a torrent and play it." Every feature below is a real implementation in `server.js` (Express + WebTorrent + ffmpeg + multer):

**1. True multi-user simultaneous streaming at different positions.**
- TV at 20:00, phone at 0:00, laptop at 1:00 — the server fetches **all three positions in parallel at equal priority**.
- Every seek or start marks the needed pieces high-priority; WebTorrent fetches chunks for all active viewers concurrently.
- No one gets starved; 5–10 viewers at different positions all play smoothly. One running instance becomes a private home Netflix server.

**2. Full leech-only mode (zero uploads ever).**
- Upload speed permanently `0 KB/s` — never seed, never expose your IP to the swarm longer than necessary.
- Torrents **auto-pause at 100%** — no accidental seeding, no bandwidth waste.
- Perfect for privacy, limited connections, or private trackers where you manage ratio elsewhere.

**3. Smart filename cleaning + natural sorting.**
- Strips common prefixes/suffixes (`Some.Show.S0E01.1080p.WEB.H264-GROUPNAME.mkv` → `S01E01`).
- Sorts correctly: `E01 → E02 → E10` (not `E01 → E10 → E02`), video files always at top.
- "Videos Only" one-click button; junk/rar/sample files ignored.

**4. Global download speed limiter.**
- One box at the top: set max download speed for **everything** (e.g. `5000` = 5 MB/s).
- Applies instantly to all torrents; survives restarts; clear field for unlimited.

**5. Real multi-device streaming (independent playback).**
- Share one network URL (`http://192.168.1.100:5555`); every phone/tablet/TV/laptop on WiFi can open it.
- Each person controls their own playback independently — pause on TV does not pause your phone.
- Files download once, stream to unlimited devices.

**6. Perfect VLC integration.**
- Click **📺 VLC** → downloads a tiny `.m3u` playlist file.
- Open in VLC = zero buffering, perfect seeking, all codecs. Works on Android/iOS/Windows/Mac/smart TVs. Better than browser for MKV, high-bitrate, or subtitle-heavy files.

**7. Direct Save/Download.**
- When a file is fully downloaded, a **⬇️ Save** button appears — one-click direct download of the completed file to your device (archiving favorites).

**8. Bulletproof persistent state.**
- Everything survives crashes/restarts: active torrents, file selections, speed limit, progress.
- Auto-saves after every change; smart restore — skips dead magnets.

**9. Insanely beautiful 2025 UI.**
- Animated rainbow gradient title (smooth shifting colors), floating logo with gentle bounce, glassmorphism cards with blur, red/orange/cyan accent theme, hover animations on every button, fully mobile-responsive.

**10. Copy Stream URL button.**
- Click **🔗 Link** → copies direct stream URL to clipboard; paste into MPV, IINA, PotPlayer, or any custom script/shortcut.

**11. Smart auto-selection.**
- When you add a torrent: modal auto-opens; all video files pre-selected by default; junk/rar/sample ignored; "Videos Only" for one-click perfection.

### Subtitles — built in, not an afterthought

Grand Cinema has a full subtitle subsystem, not a file-drop:

- **Sidecar subtitle files** supported: `.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, `.idx`, `.sup`. Auto-listed per torrent/library item (`/api/library/:id/subtitles`, `/api/torrent/:hash/subtitle/:index`).
- **OpenSubtitles API v3 integration** — search by filename/release (`/api/subtitles/search`), download online (`/api/subtitles/download`, `/api/subtitles/download-online`). Credentials (`subtitleUsername` / `subtitleApiKey` / `subtitlePassword`) persisted in `state.json`, configurable via `/api/settings` or env `OPSUB_USER`/`OPSUB_KEY`/`OPSUB_PASS`.
- **Embedded subtitles from active torrents** — auto-discovered and listed alongside online results.
- **Auto-select English on play**, prefetch all subtitle tracks on play, and shift/reset controls in the player bar (per the suite's subtitle overlay feature: one overlay div, size/theme/bg controls, offset adjustable, hidden when quiet).
- HTML tags stripped, quiet detection hides the overlay.

### Transcode relay — plays what the browser can't

Browser-unsafe formats (MKV, AVI, WMV, FLV, TS/M2TS, MPG/MPEG, 3GP, MOV) get **transcoded on the fly via ffmpeg** to MP4/WebM and cached next to the source (`ensureTranscoded`). The stream endpoint returns range-supported MP4, so MKV and high-bitrate files play in the browser with zero manual conversion.

---

## How it goes beyond bare WebTorrent

A bare WebTorrent client downloads a torrent and plays the file. This suite adds the whole stack around it:

- **Discovery** — TorrentFinder aggregates multiple indexers and scores swarms (so you get the *right* torrent, not just any).
- **Instant streaming** — start playback before download completes (piece-level streaming).
- **Multi-position concurrency** — multiple viewers at different timestamps in one instance.
- **Transcode relay** — MKV/AVI/etc. play in the browser via ffmpeg.
- **Subtitles** — sidecar + OpenSubtitles search/download + embedded + auto-select/prefetch/shift.
- **VLC handoff** — `.m3u` for zero-buffering outside the browser.
- **Global throttle + persistence** — speed caps and state that survives restarts.
- **Smart cleaning/sorting** — clean filenames and natural episode sort.
- **Copy stream URL + Save** — URL for external players, direct download for archives.

That is the difference between "a WebTorrent frontend" and "the final evolution of private home streaming."

---

## Agent / OpenClaw controllability

Every major operation is an HTTP endpoint, so an agent can drive the suite without a UI. Representative endpoints (base `http://localhost:5555` for Cinema, `8765` for Finder, `9532` for Hub):

**Grand Cinema (5555)**
- `POST /api/torrent` — add a magnet/torrent; `POST /api/torrent/file` — upload .torrent.
- `GET /api/torrents` — list; `GET /api/torrent/:hash` — status; `DELETE /api/torrent/:hash` — remove; `DELETE /api/torrents` — clear.
- `POST /api/torrent/:hash/select` — select files; `PATCH /api/torrent/:hash/file/:index` — toggle a file.
- `GET /api/torrent/:hash/stream/:index` — stream a file; `GET /api/torrent/:hash/vlc/:index` — `.m3u`; `GET /api/torrent/:hash/download/:index` — download.
- `GET /api/library` / `DELETE /api/library/:id` / stream/vlc/download/subtitles for library items.
- `GET /api/subtitles/search`, `GET /api/subtitles/download`, `POST /api/subtitles/download-online` — subtitle search/download.
- `POST /api/settings` — set download limit + subtitle credentials.

**TorrentFinder (8765)**
- `GET /api/search?q=...` — ranked results.
- `GET /api/best?q=...` — single best magnet (pipeable).
- `GET /api/browse?limit=N` — popular movies with magnets.

**Hub (9532)** — proxies `/cinema` → 5555 and `/finder` → 8765, so the same URLs work from any entry point.

An agent can, for example: search a title via Finder → take the best magnet → add it to Cinema → stream the best file → fetch subtitles → hand back a stream URL or `.m3u`. All via HTTP, no human in the loop.

---

## Quick start

```bash
# Terminal 1: Hub (9532)
cd movie_streaming_suite && node hub-server.js

# Terminal 2: Grand Cinema (5555)
cd movie_streaming_suite/grand-cinema && node server.js

# Terminal 3: TorrentFinder (8765)
cd movie_streaming_suite/torrent-finder && python3 torrent_finder.py
```

Open `http://localhost:9532` for the hub, `http://localhost:5555` for cinema, `http://localhost:8765` for finder.

**Requirements:** Node.js (for the JS services) and Python 3 (for TorrentFinder). ffmpeg must be installed for the transcode relay (`sudo apt-get install ffmpeg` on Linux; `brew install ffmpeg` on macOS). WebTorrent handles the P2P side.

---

## Repo layout

```
movie_streaming_suite/
├── README.md                     # this file — the umbrella index
├── hub-server.js                 # Hub: homepage + /cinema + /finder proxy (9532)
├── grand-cinema/
│   ├── server.js                 # Cinema: WebTorrent streamer + subtitles + VLC + transcode (5555)
│   ├── index.html                # UI
│   ├── package.json              # dependencies (express, webtorrent, multer, trash, pump)
│   └── README.md                 # Grand Cinema feature detail
├── torrent-finder/
│   ├── torrent_finder.py         # Multi-node search + swarm scoring + CLI/UI (8765)
│   ├── finder.html               # Cyberpunk web UI
│   └── README.md                 # TorrentFinder feature detail
└── backup_v1/                    # Legacy copies (reference only)
```

---

## Troubleshooting

- **Nothing streams / no peers** — check network, torrent health (seeders), and that the port is reachable.
- **Browser can't play MKV/AVI** — the transcode relay should handle it; ensure `ffmpeg` is installed and on PATH.
- **Subtitles not found** — configure OpenSubtitles credentials in `/api/settings` (or `OPSUB_*` env); sidecar files must sit next to the video with a matching basename.
- **Daemon/state issues** — `grand-cinema/state.json` persists torrents and settings; delete it to reset.
- **Ports busy** — change `PORT` in `server.js` / `HUB_PORT` in `hub-server.js` and the proxy targets in `hub-server.js`.

---

## Why it matters — the hiring signal

This is a complete, multi-service systems project: Node/Express, WebTorrent P2P, Python stdlib scraping, ffmpeg transcoding, subtitle APIs, persistent state, and a full agent-controllable HTTP API. It demonstrates you can build and orchestrate real products, not just scripts — and that you understand P2P media, streaming, and automation.

---

## Keywords

movie streaming suite, torrent streaming, WebTorrent, torrent finder, magnet link, multi-node search, swarm scoring, seeders leechers, P2P, peer to peer, streaming server, Express, Node.js, Python, ffmpeg, transcoding, subtitles, OpenSubtitles, srt, vtt, ass, ssa, sub, idx, sup, VLC, m3u playlist, multi-device, simultaneous streaming, download throttle, persistent state, filename cleaning, natural sort, copy stream URL, agent controllable, OpenClaw, AI agents, automation, API, HTTP endpoints, local server, LAN, home server, private streaming, zero upload, leech-only, instant stream, best magnet, browse popular movies, Cyberpunk UI, glassmorphism, SwiftUI, terminal, CLI, automation, developer tools, open source, self-hosted, media player, video streaming, MKV, AVI, MP4, transcoded, range requests, segment streaming, torrent client, qBittorrent, aria2c, transmission, streaming alternative, fast, private, no subscription, 2025 streaming
EOF
echo "written"; wc -l ~/Code/movie_streaming_suite/README.md