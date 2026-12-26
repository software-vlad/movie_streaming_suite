# 🎬 Movie Night — Gallery + Movies + Find

One friendly local stack for watching movies: browse a **Movie Gallery**, tap a poster, and the best copy starts playing — with big, clear subtitles already on.

> **⚠️ Legal & responsible use — read this first**
>
> This project is intended **only** for watching **your own torrents** (content you created, own, or are legally licensed to access) and **legal, freely distributable films** such as [Big Buck Bunny](https://peach.blender.org/).
>
> **The creator does NOT allow, encourage, or endorse illegal downloading, streaming, sharing, or distribution of copyrighted movies or any other content.** Do not use this software to access material you do not have the legal right to watch. You alone are responsible for complying with the laws where you live.
>
> **Legal test movie:** *Big Buck Bunny* © Blender Foundation, licensed [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) — watch or download it legally at [peach.blender.org](https://peach.blender.org/), [download.blender.org/peach/bigbuckbunny_movies](https://download.blender.org/peach/bigbuckbunny_movies/), or the [Internet Archive](https://archive.org/details/BigBuckBunny_124).

| Service | Port | Role |
|---------|------|------|
| **Hub** (`hub-server.js`) | `9532` | Home, Movie Gallery, shared design system and proxy (`/cinema`, `/finder`). |
| **Movies** (`grand-cinema/server.js`) | `5555` | The streamer: WebTorrent-based, multi-position streaming, subtitles, VLC handoff, speed cap, persistent state. |
| **Find** (`torrent-finder/torrent_finder.py`) | `8765` | Multi-source search (The Pirate Bay, Bitsearch, Torrentio), swarm scoring, gallery metadata helpers. |

A legacy copy of each lives in `backup_v1/` (reference only). The redesigned UI uses warm cream/ivory surfaces, a friendly rounded type face, chunky 48px+ buttons, and three colorways: **Warm** (default light), **Cocoa** (dark), and **Cinema red**.

---

## What's new — Movie Gallery

Open **Gallery** in the top bar (`/gallery/`):

- **Browse** popular movies in a poster grid with **Popular / Top rated / Newest** sorting, genre chips (Action, Comedy, Drama, Horror, Sci-Fi, Thriller, Animation, Romance, Family) and **Show more**.
- **Top 10 today** — a ranked horizontal poster shelf with big numerals sits above the grid on the default Popular / All view (hidden for searches, genres and other sorts).
- **Search** any title from the big search box (or press `/`).
- **Tap a poster** → a detail view opens with the backdrop, poster, rating, runtime, genres, description, cast and director, and **automatically searches every provider for the best copies** (using the movie's IMDB id).
- Copies are ranked best-first. **Instant play** (ON by default, remembered in `localStorage`) shows a short countdown on the best copy and then opens Movies with the magnet and `autoplay=1`. Copies with zero seeders are never auto-played.
- Movies skips the file picker for auto-play links, picks the largest video file and opens the player immediately. If the connection cannot be made within ~35 seconds, the dialog explains likely causes (VPN/firewall blocking peer-to-peer, or a dead copy) and stays on screen until you close it.
- **Instant play OFF** keeps you on the copies list: press **Play Best Copy**, another copy's **Play**, or **See all copies in Find** (`/finder/?q=Name Year`).

Metadata comes from **Cinemeta** (free, no API key) through the Hub's cached proxy:

- `GET /api/gallery/catalog?genre=&skip=` — popular movies (50 per page).
- `GET /api/gallery/search?q=` — title search.
- `GET /api/gallery/meta?id=tt…` — full details for one movie.

Poster and backdrop art is served from `images.metahub.space`; missing art falls back to a warm gradient with the movie's initial.

---

## Watch progress & UI polish

- **Resume playback:** the Movies player remembers where you stopped (saved locally in `suite-watch-progress` every ~2.5 s, on pause, on seek and on close; cleared when you finish, restart from the beginning, or reach the last 12 seconds).
- **Resume Movie:** in-progress library cards show a `Resume · 5:24` badge, a progress bar along the bottom of the poster, and the big button becomes **Resume Movie**. Opening that title resumes at the saved spot with a short “Resuming at 5:24” toast.
- **Continue watching on Home:** the Hub home page adds a Continue watching shelf (up to four in-progress titles, most recent first) above Recently added, using the same local progress. The hero and Recently added cards also show resume badges and progress bars, and update live across tabs.
- **Little extras:** soft animated ambient background, a sticky top bar that gains a shadow once you scroll, a back-to-top button after scrolling, count-up animated stat tiles with icons on Home, and toasts with a visible countdown bar.

---

## Find — multi-source search that actually finds copies

`/finder/` searches several sources in parallel through `/api/search` and `/api/best`:

- **The Pirate Bay** (APIBay) — classic index, big catalog.
- **Torrentio** — IMDB-addressed aggregator covering dozens of public sources (YTS, 1337x, TorrentGalaxy, RARBG, Rutracker, Rutor, Torrent9, …). When only a title is given, Cinemeta resolves the best IMDB match first.
- **Bitsearch** — plain-text fallback (the engine SolidTorrents now redirects to).

Results are de-duplicated by info hash, scored by swarm health, capped at 150, and cached for 5 minutes (the IMDB lookup is cached too).

```
Score = (Seeders × 3.5) + (Leechers × 0.8) + ProviderTrustBonus − ZeroSeedPenalty
```

- **Zero-seed penalty:** −500 points (kills dead swarms).
- **Provider trust boost:** +75 points for verified networks.
- `/api/search?q=Dune&imdb=tt1160419` — optional IMDB id for an exact match.
- `/api/best?q=Dune&imdb=tt1160419` — single best magnet.

CLI: `python3 torrent_finder.py --best "Dune 2021"`, `--cli "Dune 2021"`, `--port 8765`.

---

## Movies — the streamer

- **True multi-user streaming:** several viewers at different positions pull pieces in parallel.
- **Leech-only:** upload speed 0; torrents auto-pause at 100%.
- **Plays what browsers can't:** MKV/AVI/WMV/etc. are transcoded on the fly with ffmpeg and cached.
- **Smart filenames:** clean names, natural episode order, videos first.
- **Global download speed cap**, **persistent state** across restarts, **VLC `.m3u` handoff**, **Save file** for completed downloads, **Copy stream URL**.
- **Auto-select:** new torrents pre-select video files; gallery auto-play starts the largest video automatically.
- **Deep links:** `?play=<libraryId>`, `?magnet=<magnet>` (shows the file picker) and `?magnet=<magnet>&autoplay=1` (instant play).

### Subtitles — built in, styled, and remembered

- Sidecar files (`.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`), embedded tracks from active torrents, and OpenSubtitles search/download (credentials via `/api/settings` or `OPSUB_USER`/`OPSUB_KEY`/`OPSUB_PASS`).
- **Every available English subtitle is included automatically**: on playback the app gathers sidecar files, embedded tracks **and** the full OpenSubtitles result list, then quietly downloads them all in the background (two at a time) so every track in the list is ready to switch to — no extra clicks.
- Six **style presets** with live previews: Classic, Big & Bold, Cinema Yellow, High Contrast, Clean Outline, Sky Blue.
- Fine controls: text size, color, background (none/soft/solid), **timing nudges `← 0.2s` / `0.2s →`**, coarser `−0.5s` / `+0.5s`, and **Reset timing** — plus per-movie track memory (`Remember for this movie`).
- Subtitles render above the player controls, zoom (hide black bars) is ON by default, and subtitle preferences persist in `localStorage` (`suite-sub-prefs`, `suite-sub-choices`, `suite-sub-memory`, `suite-player-fit`).

---

## Run it

```bash
cd ~/Code/movie_streaming_suite
./start.sh          # start everything and wait until it's ready
./start.sh open     # same, then open http://localhost:9532 in your browser
./start.sh stop     # stop all three services
./start.sh restart  # stop, then start again
./start.sh status   # see what's running
```

The launcher starts **Movies (5555)**, **Find (8765)** and **Hub (9532)** in the background, checks each one is answering, and prints the links. Logs are written to `.logs/` (`hub.log`, `cinema.log`, `finder.log`). It automatically picks a Python that has FastAPI/Uvicorn installed for Find, and it's safe to run again when things are already running.

Open `http://localhost:9532` for Home, `/gallery/` for the Gallery, `/cinema/` for Movies and `/finder/` for Find.

<details>
<summary>Or start the three services by hand (three terminals)</summary>

```bash
# Terminal 1 — Hub (9532)
cd movie_streaming_suite && node hub-server.js

# Terminal 2 — Movies (5555)
cd movie_streaming_suite/grand-cinema && node server.js

# Terminal 3 — Find (8765)
cd movie_streaming_suite/torrent-finder && python3 torrent_finder.py
```

</details>

**Requirements:** Node.js (Hub, Movies), Python 3.9+ stdlib + FastAPI/Uvicorn (Find), ffmpeg for the transcode relay (`brew install ffmpeg` on macOS, `sudo apt-get install ffmpeg` on Linux).

---

## Agent-friendly endpoints

Hub (`http://localhost:9532`) proxies everything:

- **Gallery:** `GET /api/gallery/catalog`, `/api/gallery/search?q=`, `/api/gallery/meta?id=tt…`
- **Find:** `GET /api/search?q=&imdb=`, `GET /api/best?q=&imdb=`, `GET /api/browse?limit=N`
- **Movies (via `/api/*`):** `POST /api/torrent` (magnet), `POST /api/torrent/file`, `GET /api/torrents`, `GET/DELETE /api/torrent/:hash`, `POST /api/torrent/:hash/select`, `GET /api/torrent/:hash/stream/:index`, `GET /api/torrent/:hash/vlc/:index`, `GET /api/library`, `GET /api/subtitles/search`, `POST /api/subtitles/download-online`, `POST /api/settings`.

A typical agent flow: search Gallery or Find → take the best magnet → `POST /api/torrent` → stream the chosen file → fetch subtitles → return the stream URL or `.m3u`.

---

## Repo layout

```
movie_streaming_suite/
├── README.md                 # this file
├── hub-server.js             # Hub: Home + Gallery + /api proxy + /cinema + /finder (9532)
├── hub-home.html             # Home page
├── gallery.html              # Movie Gallery (catalog, search, detail dialog, auto-play)
├── shared/
│   ├── suite.css             # Warm design system, themes, mobile layout
│   ├── suite.js              # Top bar, footer, themes, icons, API helper, toasts
│   └── favicon.svg
├── grand-cinema/
│   ├── server.js             # Movies: WebTorrent streamer + subtitles + VLC + transcode (5555)
│   └── index.html            # Movies player UI
├── torrent-finder/
│   ├── torrent_finder.py     # Find: multi-source search + scoring + CLI (8765)
│   └── finder.html           # Find UI
└── backup_v1/ (legacy, untouched)  ·  backup_v2/ (pre-gallery snapshot)
```

---

## Troubleshooting

- **Stuck on “Connecting to peers and fetching metadata…”** — most free VPNs and many corporate/region VPNs block peer-to-peer traffic. Turn the VPN off (or split-tunnel the browser/localhost) and try again. Also check the copy has seeders — Instant play will not auto-start a zero-seeder copy, and it shows the hint after ~35 seconds.
- **Browser can't play a format** — the transcode relay handles it if `ffmpeg` is on PATH.
- **Gallery says the movie database isn't answering** — Cinemeta needs internet access; posters are loaded from `images.metahub.space` and missing ones fall back to a gradient tile.
- **No copies for a title** — Torrentio/Bitsearch/Cinemeta all need internet; try Find with a shorter name.
- **State reset** — `grand-cinema/state.json` holds torrents/settings; delete it while Movies is stopped.
- **Ports already in use** — change `PORT` in `server.js` / `HUB_PORT` in `hub-server.js` and the proxy targets in `hub-server.js`.

---

## Keywords

movie gallery, movie streaming, torrent streaming, WebTorrent, magnet link, Torrentio, Cinemeta, Bitsearch, The Pirate Bay, swarm scoring, seeders, subtitles, OpenSubtitles, srt, vtt, VLC, m3u, multi-device streaming, transcode, ffmpeg, instant play, auto-play, warm UI, senior friendly, local server, home theater, agent controllable, HTTP API
