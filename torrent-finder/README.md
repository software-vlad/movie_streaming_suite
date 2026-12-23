# ⚡ TorrentFinder v2.0

> **Quantum Multi-Node Torrent Search Engine & Magnet Extractor**

`TorrentFinder` is a lightweight, ultra-fast Python application that concurrently aggregates results across multiple public torrent indexers, deduplicates candidates, scores swarm health (seeders/leechers ratio), and outputs raw magnet links via an interactive Cyberpunk Glassmorphism Web UI or direct CLI automation.

---

## ✨ Features

- **⚡ Zero Dependencies**: Built using pure **Python 3 standard libraries** (`http.server`, `urllib`, `concurrent.futures`, `json`). No `pip install` required!
- **🌐 Cyberpunk Web UI**: Embedded single-file HTML/CSS/JS frontend with glassmorphism backdrop blur effects, real-time query feedback, and animated toast copy buttons.
- **🚀 Concurrent Multi-Node Aggregation**: Queries multiple public APIs simultaneously in under `<300ms`.
- **🧠 Swarm Scoring Algorithm**: Smart ranking that penalizes dead swarms, rewards verified network encodings, and sorts by real health rather than just raw reported seed counts.
- **⚡ One-Click "Best Magnet"**: Get the single highest-scoring magnet link immediately with a single click or command.
- **💻 CLI & Automation Friendly**: Includes flags (`--cli` and `--best`) to pipe magnet links straight into torrent clients like `aria2c`, `qbittorrent`, or `transmission-cli`.

---

## 🛠️ Installation & Setup

1. **Clone or create the directory structure:**
```bash
mkdir torrent_finder
cd torrent_finder
Ensure you have Python 3 installed:
code
Bash
python3 --version
(That's it! No pip install required).
🚀 Usage Guide
1. Web UI Mode (Default)
To launch the Web UI and automatically open your default browser:
code
Bash
python3 app.py
Access the web interface at http://localhost:5000.
Use "Search Engine" for ranked results or "⚡ Best Magnet" to automatically grab and copy the highest-health magnet link.
Custom Port:
code
Bash
python3 app.py --port 8080
2. CLI Terminal Mode
View top ranked results formatted in your terminal:
code
Bash
python3 app.py --cli "beverly hills ninja"
Terminal Output Example:
code
Text
⚡ TorrentFinder // Querying swarm for: 'beverly hills ninja'...

RANK  SEEDS   LEECH   SIZE       PROVIDER        TITLE
==========================================================================================
1     142     12      1.45 GB    ThePirateBay    Beverly Hills Ninja (1997) 1080p WebRip...
2     88      5       750.20 MB  YTS Network     Beverly Hills Ninja (1997) [720p] [YTS]
3     24      1       2.10 GB    SolidTorrents   Beverly.Hills.Ninja.1997.1080p.BluRay.x264...

🏆 BEST MAGNET LINK:
magnet:?xt=urn:btih:3a7b8f9e01c2...&dn=Beverly+Hills+Ninja...
3. Piping Best Magnet into Downloaders
Extract ONLY the raw magnet URI directly to stdout using --best:
code
Bash
python3 app.py --best "ubuntu 24.04 desktop iso"
Pipe into aria2c:
code
Bash
aria2c "$(python3 app.py --best "arch linux iso")"
Pipe into transmission-cli:
code
Bash
transmission-remote --add "$(python3 app.py --best "debian iso")"
⚙️ Swarm Scoring Formula
Results are scored dynamically using the following health equation:
Score
=
(
Seeders
×
3.5
)
+
(
Leechers
×
0.8
)
+
ProviderTrustBonus
−
ZeroSeedPenalty
Score=(Seeders×3.5)+(Leechers×0.8)+ProviderTrustBonus−ZeroSeedPenalty
Zero Seed Penalty: 
−
500
−500
 points for zero seeders.
Provider Trust Boost: 
+
75
+75
 points for verified high-quality networks (e.g., YTS).
📜 License
MIT License. Open source and built for high-speed terminal and web workflows.
code
Code
