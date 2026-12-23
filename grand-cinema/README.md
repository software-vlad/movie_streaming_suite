# 🎬 Grand Cinema – All the New & Cool Shit Explained (2025 Edition)

Here’s everything that makes Grand Cinema **actually next-level** compared to every other torrent streamer out there. No bullshit, no fluff – just the raw features that make you go “holy shit, finally.”

### 🔥 **Brand New Killer Feature: True Multi-User Simultaneous Streaming (Different Positions!)**

This is the one you’ve been waiting for.

**Scenario:**  
You’re watching a movie on your TV at the 20-minute mark.  
Your girlfriend starts the **same exact movie** on her phone from the beginning.  
Your friend jumps in on his laptop at the 1-hour mark.

**What happens now?**  
Grand Cinema intelligently downloads **ALL three different positions at the same time** with equal priority.

- Every time someone seeks or starts playback → the server instantly marks the needed pieces as **high priority**.
- WebTorrent fetches chunks for **all active viewers in parallel**.
- No one gets starved. Everyone gets smooth playback.
- Works perfectly even with 5–10 people watching the same file at completely different times.

**Result:** One single running instance on your PC now acts like a real private Netflix server for the entire house. 🎉

### 🔒 **Full Leech-Only Mode (Zero Uploads Ever)**

- Upload speed permanently set to **0 KB/s** – you never seed, never expose your IP to the swarm longer than necessary.
- Torrents **automatically pause at 100%** – no accidental seeding, no bandwidth waste.
- Perfect for privacy, limited connections, or private trackers where you manage ratio elsewhere.

### 🎨 **Smart Filename Cleaning + Natural Sorting**

Before:  
`Some.Show.S0E01.1080p.WEB.H264-GROUPNAME.mkv`  
`Some.Show.S0E02.1080p.WEB.H264-GROUPNAME.mkv`

After in Grand Cinema:  
`S01E01`  
`S01E02`  
`S01E03`  

- Automatically detects and removes common prefixes/suffixes
- Displays clean episode names
- Sorts correctly (E01 → E02 → E10, not E01 → E10 → E02)
- Video files always appear at the top

### ⚡ **Global Download Speed Limiter**

One single box at the top → set max download speed for **everything**.

- Want to cap at 5 MB/s while gaming? Type `5000` → done.
- Want unlimited at night? Clear the field → full speed.
- Applies instantly to all torrents
- Survives restarts

### 📱 **Real Multi-Device Streaming (Independent Playback)**

- Share one network URL (e.g., http://192.168.1.100:5555)
- Every phone, tablet, TV, laptop on your WiFi can open it
- Each person controls their own playback independently
- No sync forced – pause on TV doesn’t pause your phone
- Files download **once**, stream to **unlimited devices**

### 📺 **Perfect VLC Integration**

Click **📺 VLC** → downloads a tiny `.m3u` playlist file

- Open in VLC = zero buffering, perfect seeking, all codecs supported
- Works on Android, iOS (via VLC app), Windows, Mac, smart TVs
- Better than browser for MKV, high-bitrate, or subtitle-heavy files

### ⬇️ **Direct Save/Download Button**

When a file is fully downloaded:

- New **⬇️ Save** button appears
- One click = direct download of the completed file to your device
- Perfect for archiving favorites

### 💾 **Bulletproof Persistent State**

- Everything survives crashes/restarts:
  - Active torrents
  - File selections
  - Speed limit
  - Progress
- Auto-saves after every change
- Smart restore – skips dead magnets

### 🎭 **Insanely Beautiful 2025 UI**

- Animated rainbow gradient title (smooth shifting colors)
- Floating logo with gentle bounce
- Glassmorphism cards with blur effects
- Red/orange/cyan accent theme
- Hover animations on every button
- Fully mobile-responsive

### 🔗 **Copy Stream URL Button**

Click **🔗 Link** → copies direct stream URL to clipboard

- Paste into any player (MPV, IINA, PotPlayer, etc.)
- Use in custom scripts or shortcuts

### 🧠 **Smart Auto-Selection**

When you add a torrent:

- Modal auto-opens
- All video files are **pre-selected** by default
- Junk/rar/sample files ignored
- “Videos Only” button for one-click perfection

There’s literally no other torrent streamer in 2025 that combines:

- Instant streaming
- Zero seeding
- Multi-user different-position support
- Gorgeous modern UI
- VLC perfection
- Global speed control
- Persistent state
- Smart filename cleaning

**Grand Cinema isn’t just another WebTorrent frontend.**

It’s the **final evolution** of private home streaming.

One link. One running app. Entire household watching whatever they want, whenever they want, however they want.

No subscriptions. No seeding. No ugly UI. No limits.

**Welcome to 2025 streaming.** 🚀🎬
---

### 🎭 **Subtitles — sidecar + OpenSubtitles**

- Sidecar files supported: `.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, `.idx`, `.sup` — listed per torrent/library item.
- OpenSubtitles API v3 integration: search by filename/release (`/api/subtitles/search`), download online (`/api/subtitles/download`, `/api/subtitles/download-online`).
- Credentials (`subtitleUsername` / `subtitleApiKey`) persisted in `state.json`, configurable via `/api/settings` or `OPSUB_USER` / `OPSUB_KEY` env.
- Auto-select English on play; prefetch all subtitle tracks; shift/reset controls in the player bar; overlay hidden when quiet.

---

### 🤖 **Agent / OpenClaw controllability**

Every major operation is an HTTP endpoint — an agent can drive the suite without a UI:
- `POST /api/torrent` / `POST /api/torrent/file` — add a magnet or `.torrent`
- `GET /api/torrents` / `GET /api/torrent/:hash` — list & status
- `GET /api/torrent/:hash/stream/:index` — stream a file
- `GET /api/subtitles/search` / `GET /api/subtitles/download` — subtitle search/download
- `POST /api/settings` — set download limit + subtitle credentials

An agent can search a title → take the best magnet → add it to Cinema → stream the best file → fetch subtitles → hand back a stream URL. All via HTTP, no human in the loop.
