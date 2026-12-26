import express      from 'express';
import WebTorrent   from 'webtorrent';
import path         from 'path';
import http         from 'http';
import pump         from 'pump';
import { fileURLToPath } from 'url';
import fs           from 'fs';
import os           from 'os';
import multer       from 'multer';
import trash        from 'trash';
import { randomUUID, createHash } from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const PORT            = 5555;
const DOWNLOADS_DIR   = path.join(__dirname, 'downloads');
const UPLOADS_DIR     = path.join(__dirname, 'uploads');
const SHARED_DIR      = path.join(__dirname, '..', 'shared');
const TRANSCODE_DIR   = path.join(__dirname, '.stream-cache');
const STATE_FILE      = path.join(__dirname, 'state.json');
const CONNECT_TIMEOUT = 60_000;
const RESTORE_TIMEOUT = 45_000;
const GRADUATION_TICK = 5_000;

const VIDEO_EXTS = new Set([
    '.mp4','.mkv','.avi','.mov','.wmv','.flv','.webm',
    '.m4v','.mpg','.mpeg','.3gp','.ogv','.ts','.m2ts'
]);

const MIME_MAP = {
    '.mp4':'video/mp4',    '.m4v':'video/mp4',
    '.mkv':'video/x-matroska', '.webm':'video/webm',
    '.avi':'video/x-msvideo',  '.mov':'video/quicktime',
    '.wmv':'video/x-ms-wmv',   '.flv':'video/x-flv',
    '.mpg':'video/mpeg',       '.mpeg':'video/mpeg',
    '.3gp':'video/3gpp',       '.ogv':'video/ogg',
    '.ts':'video/mp2t',        '.m2ts':'video/mp2t',
};

// Formats the browser's native <video> cannot decode reliably (esp. Chrome).
// Non-web-safe files get transcoded on the fly via ffmpeg to WebM/MP4.
const BROWSER_UNSAFE = new Set(['.mkv', '.avi', '.wmv', '.flv', '.mts', '.m2ts', '.mpg', '.mpeg', '.3gp', '.ts']);
const toMatroskaSafe = (name) => BROWSER_UNSAFE.has(fileExt(name));

// ═══════════════════════════════════════════════════════════════════════════════
// PURE UTILITIES
// ═══════════════════════════════════════════════════════════════════════════════

const fileExt  = (name) => path.extname(name).toLowerCase();
const VIDEO_EXTS_SET = VIDEO_EXTS;
const SUBTITLE_EXTS = new Set(['.srt', '.vtt', '.ass', '.ssa', '.sub', '.idx', '.sup']);
const isSubtitle  = (name) => SUBTITLE_EXTS.has(fileExt(name));
const isVideo  = (name) => VIDEO_EXTS.has(fileExt(name));
const toMp4 = (name) => name.replace(/\.[^.]+$/, '') + '.mp4';

// Transcode relay: for browser-unsafe files, run ffmpeg once and cache the
// result in TRANSCODE_DIR (outside downloads/, so cached files never show up
// as duplicate library entries). Three tiers:
//   1. remux (copy video + audio)              — near-instant for h264/hevc/aac in MKV
//   2. copy video, convert audio to AAC        — fast, fixes DTS/AC3/TrueHD soundtracks
//   3. full H.264/AAC transcode                — slow fallback for exotic codecs
const COPY_VIDEO = new Set(['h264', 'hevc', 'vp9', 'av1', 'vp8']);
const COPY_AUDIO = new Set(['aac', 'mp3', 'opus', 'vorbis', 'flac']);
const transcodeCache = new Map(); // cachePath -> Promise<cachePath>

async function probeMedia(fullPath) {
    try {
        const { stdout } = await execFileAsync('ffprobe', [
            '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', fullPath
        ], { maxBuffer: 16 * 1024 * 1024 });
        return JSON.parse(stdout);
    } catch { return null; }
}

async function ensureTranscoded(fullPath) {
    if (!toMatroskaSafe(fullPath)) return fullPath;
    fs.mkdirSync(TRANSCODE_DIR, { recursive: true });
    const key = createHash('sha1').update(fullPath).digest('hex').slice(0, 16);
    const mp4Path = path.join(TRANSCODE_DIR, `${key}.mp4`);
    if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 0) return mp4Path;
    if (transcodeCache.has(mp4Path)) return transcodeCache.get(mp4Path);

    const job = (async () => {
        const info = await probeMedia(fullPath);
        const streams = info?.streams ?? [];
        const v = streams.find(s => s.codec_type === 'video' && s.disposition?.attached_pic !== 1);
        const a = streams.find(s => s.codec_type === 'audio');
        const vcodec = (v?.codec_name ?? '').toLowerCase();
        const acodec = (a?.codec_name ?? '').toLowerCase();
        const copyVideo = COPY_VIDEO.has(vcodec);
        const copyAudio = !a || COPY_AUDIO.has(acodec);
        const args = ['-y', '-loglevel', 'error', '-i', fullPath, '-map', '0:v:0', '-sn', '-dn'];
        if (a) args.push('-map', '0:a:0');
        if (copyVideo) {
            args.push('-c:v', 'copy');
            if (vcodec === 'hevc') args.push('-tag:v', 'hvc1');
        } else {
            args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p');
        }
        if (a) {
            if (copyAudio && copyVideo) args.push('-c:a', 'copy');
            else args.push('-c:a', 'aac', '-b:a', '192k', '-ac', '2');
        }
        const tmpPath = `${mp4Path}.${process.pid}.part.mp4`;
        args.push('-movflags', '+faststart', tmpPath);
        const tier = copyVideo ? (copyAudio ? 'remux' : 'video-copy + AAC audio') : 'full H.264 transcode';
        console.log(`[transcode] ${tier}: ${path.basename(fullPath)}`);
        try {
            await execFileAsync('ffmpeg', args, { maxBuffer: 64 * 1024 * 1024 });
            fs.renameSync(tmpPath, mp4Path);
            return mp4Path;
        } catch (e) {
            try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch {}
            console.error('[transcode] failed for', fullPath, '-', e.message?.slice(0, 300));
            throw new Error('Could not prepare this file for browser playback');
        }
    })();
    transcodeCache.set(mp4Path, job);
    job.catch(() => transcodeCache.delete(mp4Path));
    return job;
}
const mimeFor  = (name) => MIME_MAP[fileExt(name)] ?? 'video/mp4';
const safeFile = (name) => name.replace(/[^a-zA-Z0-9.\-_() ]/g, '_').replace(/\s+/g, ' ').trim();

function getNetworkIP() {
    for (const ifaces of Object.values(os.networkInterfaces())) {
        for (const iface of ifaces) {
            if (iface.family === 'IPv4' && !iface.internal) return iface.address;
        }
    }
    return '127.0.0.1';
}

function naturalCompare(a, b) {
    const tokenize = s => {
        const tokens = [];
        s.replace(/(\d+)|(\D+)/g, (_, n, t) => tokens.push(n !== undefined ? Number(n) : t));
        return tokens;
    };
    const ta = tokenize(String(a)), tb = tokenize(String(b));
    for (let i = 0; i < Math.min(ta.length, tb.length); i++) {
        const d = typeof ta[i] === typeof tb[i]
            ? (typeof ta[i] === 'number' ? ta[i] - tb[i] : ta[i].localeCompare(tb[i]))
            : (typeof ta[i] === 'number' ? -1 : 1);
        if (d !== 0) return d;
    }
    return ta.length - tb.length;
}

function findCommonPrefix(strings) {
    if (strings.length < 2) return '';
    const sorted = [...strings].sort();
    const first = sorted[0], last = sorted.at(-1);
    let i = 0;
    while (i < first.length && first[i] === last[i]) i++;
    let prefix = first.slice(0, i);
    const m = prefix.match(/^(.+?)(?=[Ss]\d+[Ee]\d+|\d+x\d+|\[\d+\])/);
    if (m) prefix = m[1];
    return prefix.replace(/[\s.\-_]+$/, '');
}

function findCommonSuffix(strings) {
    if (strings.length < 2) return '';
    const sorted = [...strings].sort();
    const first = sorted[0], last = sorted.at(-1);
    let i = 0;
    while (i < first.length && first.at(-1-i) === last.at(-1-i)) i++;
    return first.slice(first.length - i).replace(/^[\s.\-_]+/, '');
}

function processFiles(files) {
    if (!files.length) return { commonPrefix: '', commonSuffix: '', files: [] };

    const videoNames = files.filter(f => isVideo(f.name)).map(f => f.name);
    let commonPrefix = videoNames.length > 1 ? findCommonPrefix(videoNames) : '';
    let commonSuffix = videoNames.length > 1 ? findCommonSuffix(videoNames) : '';
    if (commonPrefix.length < 3) commonPrefix = '';
    if (commonSuffix.length < 5) commonSuffix = '';

    const result = files.map(f => {
        let displayName = f.name;
        if (isVideo(f.name) && (commonPrefix || commonSuffix)) {
            if (commonPrefix) displayName = displayName.slice(commonPrefix.length);
            if (commonSuffix) displayName = displayName.slice(0, displayName.length - commonSuffix.length);
            displayName = displayName.replace(/^[\s.\-_]+|[\s.\-_]+$/g, '').replace(/\./g, ' ');
        }
        return { ...f, displayName: displayName || f.name, fullName: f.name, isVideo: isVideo(f.name), isSubtitle: isSubtitle(f.name) };
    });

    result.sort((a, b) => {
        if (a.isVideo !== b.isVideo) return a.isVideo ? -1 : 1;
        return naturalCompare(a.displayName, b.displayName);
    });

    return { commonPrefix, commonSuffix, files: result };
}

/**
 * Unified HTTP range-aware streaming.
 * streamFactory(start?, end?) => Readable
 */
function streamRange(req, res, totalSize, streamFactory, mimeType) {
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'no-store');

    if (!range) {
        res.setHeader('Content-Length', totalSize);
        res.status(200);
        pump(streamFactory(), res, () => {});
        return;
    }

    const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
    if (!m || (m[1] === '' && m[2] === '')) {
        res.writeHead(416, { 'Content-Range': `bytes */${totalSize}` });
        res.end();
        return;
    }
    let start, end;
    if (m[1] === '') {                      // suffix range: last N bytes
        const suffix = parseInt(m[2], 10);
        start = Math.max(0, totalSize - suffix);
        end = totalSize - 1;
    } else {
        start = parseInt(m[1], 10);
        end = m[2] === '' ? totalSize - 1 : Math.min(parseInt(m[2], 10), totalSize - 1);
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= totalSize || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${totalSize}` });
        res.end();
        return;
    }

    res.writeHead(206, {
        'Content-Range':  `bytes ${start}-${end}/${totalSize}`,
        'Content-Length': end - start + 1,
    });
    pump(streamFactory(start, end), res, () => {});
}

// ═══════════════════════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════════════════════
//
// activeTorrents : Map<infoHash, Torrent>
// fileSelection  : Map<infoHash, Set<number>>
// library        : Map<id, LibraryEntry>

const activeTorrents  = new Map();
const fileSelection   = new Map();
const library         = new Map();
let downloadLimitKBps = null;
let settings = { subtitleUsername: '', subtitleApiKey: '' };

// ═══════════════════════════════════════════════════════════════════════════════
// PERSISTENCE
// ═══════════════════════════════════════════════════════════════════════════════

function persistState() {
    const state = {
        torrents: [...activeTorrents.values()].map(t => ({
            magnetURI:     t._magnetURI ?? null,
            infoHash:      t.infoHash,
            selectedFiles: [...(fileSelection.get(t.infoHash) ?? new Set())]
        })),
        library: [...library.values()],
        downloadLimitKBps,
        subtitleUsername: settings.subtitleUsername,
        subtitleApiKey: settings.subtitleApiKey,
        subtitlePassword: settings.subtitlePassword
    };
    try {
        fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
    } catch (e) {
        console.error('[state] save failed:', e.message);
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// LOCAL LIBRARY
// ═══════════════════════════════════════════════════════════════════════════════

function libraryHasPath(fullPath) {
    for (const e of library.values()) if (e.fullPath === fullPath) return true;
    return false;
}

function restoreLibrary(entries = []) {
    for (const e of entries) {
        if (fs.existsSync(e.fullPath)) library.set(e.id, e);
    }
}

/** Walk DOWNLOADS_DIR and add any video files not already tracked. */
async function scanOrphans() {
    if (!fs.existsSync(DOWNLOADS_DIR)) return;

    const walk = async (dir) => {
        let entries;
        try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); }
        catch { return; }

        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                await walk(fullPath);
            } else if (isVideo(entry.name) && !libraryHasPath(fullPath)) {
                const stat = await fs.promises.stat(fullPath).catch(() => null);
                if (!stat) continue;
                const id = randomUUID();
                library.set(id, {
                    id,
                    name:             entry.name,
                    fullPath,
                    relativePath:     path.relative(DOWNLOADS_DIR, fullPath),
                    size:             stat.size,
                    addedAt:          stat.mtimeMs,
                    originalInfoHash: null
                });
            }
        }
    };

    await walk(DOWNLOADS_DIR);
}

// ═══════════════════════════════════════════════════════════════════════════════
// WEBTORRENT
// NOTE: Do NOT set uploadLimit or call throttleUpload — WebTorrent requires
// upload connections to bootstrap peer discovery and piece exchanges.
// Attempting to set upload to 0 breaks torrent connectivity entirely.
// ═══════════════════════════════════════════════════════════════════════════════

const client = new WebTorrent({ maxConns: 100, dht: true, tracker: true });

// A single webtorrent async race shouldn't kill the whole streamer
process.on('uncaughtException', e => {
    console.error('[uncaught]', e && e.stack ? e.stack.split('\n').slice(0,6).join('\n') : e);
});

function applyDownloadLimit(kbps) {
    downloadLimitKBps = (typeof kbps === 'number' && kbps > 0) ? kbps : null;
    // -1 = no limit in WebTorrent
    client.throttleDownload(downloadLimitKBps ? downloadLimitKBps * 1024 : -1);
}

// ═══════════════════════════════════════════════════════════════════════════════
// GRADUATION: 100% torrent file → local library entry, deselect from torrent
// ═══════════════════════════════════════════════════════════════════════════════

function graduateFile(torrent, file, fileIndex) {
    // Build the full path — WebTorrent stores file.path as the sub-path
    // relative to torrent.path
    const fullPath = path.join(DOWNLOADS_DIR, file.path);
    if (!fs.existsSync(fullPath) || libraryHasPath(fullPath)) return false;

    const id = randomUUID();
    library.set(id, {
        id,
        name:             file.name,
        fullPath,
        relativePath:     path.relative(DOWNLOADS_DIR, fullPath),
        size:             file.length,
        addedAt:          Date.now(),
        originalInfoHash: torrent.infoHash
    });

    const sel = fileSelection.get(torrent.infoHash);
    if (sel) sel.delete(fileIndex);
    file.deselect();

    console.log(`📚 Graduated: ${file.name}`);
    return true;
}

function graduationTick() {
    let dirty = false;

    for (const [hash, torrent] of activeTorrents) {
        const sel = fileSelection.get(hash);
        if (!sel || sel.size === 0) continue;

        for (const idx of [...sel]) {
            const file = torrent.files[idx];
            if (!file || file.length === 0) continue;
            // downloaded >= length means 100%
            if (file.downloaded >= file.length && file.length > 0) {
                if (graduateFile(torrent, file, idx)) dirty = true;
            }
        }

        // Keep the torrent alive even after everything is downloaded.
        // Destroying it would drop the swarm connection and break any active stream.
        // Torrent stays connected so playback continues uninterrupted.
    }

    if (dirty) persistState();
}

setInterval(graduationTick, GRADUATION_TICK).unref();

// ═══════════════════════════════════════════════════════════════════════════════
// STATE LOADING
// ═══════════════════════════════════════════════════════════════════════════════

async function loadState() {
    if (!fs.existsSync(STATE_FILE)) {
        await scanOrphans();
        persistState();
        return;
    }

    let state;
    try {
        state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    } catch (e) {
        console.error('[state] parse error:', e.message);
        await scanOrphans();
        return;
    }

    if (state.downloadLimitKBps) applyDownloadLimit(state.downloadLimitKBps);
    if (state.subtitleUsername) settings.subtitleUsername = state.subtitleUsername;
    if (state.subtitleApiKey) settings.subtitleApiKey = state.subtitleApiKey;
    if (state.subtitlePassword) settings.subtitlePassword = state.subtitlePassword;
    restoreLibrary(state.library ?? []);

    const torrentList = (state.torrents ?? []).filter(td => td.magnetURI);
    console.log(`📂 Restoring ${torrentList.length} torrent(s)…`);

    for (const td of torrentList) {
        try {
            await new Promise((resolve, reject) => {
                let settled = false;
                const done = (fn, val) => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    fn(val);
                };

                const t = client.add(td.magnetURI, { path: DOWNLOADS_DIR });
                t._magnetURI = td.magnetURI;

                const timer = setTimeout(
                    () => done(reject, new Error('restore timeout')),
                    RESTORE_TIMEOUT
                );

                t.once('ready', () => {
                    // Deselect everything first, then re-apply saved selection
                    t.files.forEach(f => f.deselect());
                    const sel = new Set((td.selectedFiles ?? []).filter(i => i < t.files.length));
                    fileSelection.set(t.infoHash, sel);
                    sel.forEach(i => t.files[i]?.select());
                    activeTorrents.set(t.infoHash, t);
                    console.log(`  ✓ ${t.name} (${sel.size} file(s) selected)`);
                    done(resolve);
                });

                t.once('error', e => {
                    console.warn(`  ✗ Torrent error: ${e.message}`);
                    done(reject, e);
                });
            });
        } catch (e) {
            console.warn(`  ✗ Skipped: ${e.message}`);
        }
    }

    await scanOrphans();
    persistState();
}

// ═══════════════════════════════════════════════════════════════════════════════
// TORRENT HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function addTorrentAsync(source, magnetURI = null, timeoutMs = CONNECT_TIMEOUT) {
    return new Promise((resolve, reject) => {
        let settled = false;
        const done = (fn, val) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            fn(val);
        };

        const t = client.add(source, { path: DOWNLOADS_DIR });
        if (magnetURI) t._magnetURI = magnetURI;

        const timer = setTimeout(() => {
            try { client.remove(t.infoHash); } catch {}
            done(reject, new Error('Connection timeout — no peers found'));
        }, timeoutMs);

        t.once('ready', () => {
            t.files.forEach(f => f.deselect());
            activeTorrents.set(t.infoHash, t);
            done(resolve, t);
        });

        t.once('error', e => {
            try { client.remove(t.infoHash); } catch {}
            done(reject, e);
        });
    });
}

function autoSelectVideos(torrent) {
    const sel = new Set();
    torrent.files.forEach((f, i) => {
        if (isVideo(f.name)) { f.select(); sel.add(i); }
    });
    fileSelection.set(torrent.infoHash, sel);
}

function torrentPayload(t) {
    const sel = fileSelection.get(t.infoHash) ?? new Set();
    const raw = t.files.map((f, i) => ({
        name: f.name, length: f.length, index: i,
        selected: sel.has(i),
        progress: f.length > 0 ? f.downloaded / f.length : 0
    }));
    const processed = processFiles(raw);
    return {
        infoHash:      t.infoHash,
        name:          t.name,
        progress:      t.progress,
        downloadSpeed: t.downloadSpeed,
        numPeers:      t.numPeers,
        ...processed,
    };
}

function sendM3U(res, name, streamUrl) {
    const safeName = name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    res.setHeader('Content-Type',        'audio/x-mpegurl');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.m3u"`);
    res.setHeader('Cache-Control',       'no-cache');
    res.send(`#EXTM3U\n#EXTINF:-1,${name}\n${streamUrl}\n`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// EXPRESS APP
// ═══════════════════════════════════════════════════════════════════════════════

const NETWORK_IP = getNetworkIP();
[DOWNLOADS_DIR, UPLOADS_DIR].forEach(d => fs.mkdirSync(d, { recursive: true }));

const upload = multer({ dest: UPLOADS_DIR });
const app    = express();
app.use(express.json());
fs.mkdirSync(TRANSCODE_DIR, { recursive: true });

// ─── Static ──────────────────────────────────────────────────────────────────

app.use('/shared', express.static(SHARED_DIR, { maxAge: '5m' }));
app.get('/favicon.ico', (_req, res) => res.sendFile(path.join(SHARED_DIR, 'favicon.svg')));
app.get('/favicon.svg', (_req, res) => res.sendFile(path.join(SHARED_DIR, 'favicon.svg')));

app.get('/', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Proxy /finder/* to Finder port 8765 so cinema nav works via hub-relative paths
app.use('/finder', (req, res) => {
    const target = 'http://127.0.0.1:8765';
    const url = req.url.replace(/^\/finder/, '') || '/';
    const proxyReq = http.request(
        { host: '127.0.0.1', port: 8765, path: url, method: req.method, headers: req.headers },
        (proxyRes) => {
            res.writeHead(proxyRes.statusCode, { ...proxyRes.headers, 'access-control-allow-origin': '*' });
            proxyRes.pipe(res);
        }
    );
    proxyReq.on('error', () => { res.writeHead(502); res.end('Finder unavailable'); });
    req.pipe(proxyReq);
});

// Proxy /cinema/* to itself (for hub-proxied access)
app.use('/cinema', (req, res) => {
    const url = req.url.replace(/^\/cinema/, '') || '/';
    res.redirect(url);
});

// ─── Settings ────────────────────────────────────────────────────────────────

app.get('/api/settings', (_req, res) =>
    res.json({
        downloadLimitKBps, networkIP: NETWORK_IP, port: PORT,
        subtitleConfigured: !!(settings.subtitleUsername && settings.subtitleApiKey)
    })
);

app.post('/api/settings', (req, res) => {
    const { downloadLimitKBps: kbps, subtitleUsername, subtitleApiKey, subtitlePassword } = req.body;
    if (kbps !== undefined) { downloadLimitKBps = kbps; applyDownloadLimit(kbps); }
    if (subtitleUsername !== undefined) settings.subtitleUsername = subtitleUsername;
    if (subtitleApiKey !== undefined) settings.subtitleApiKey = subtitleApiKey;
    if (subtitlePassword !== undefined) settings.subtitlePassword = subtitlePassword;
    persistState();
    res.json({ downloadLimitKBps, subtitleUsername, subtitleApiKey: subtitleApiKey ? '***' : undefined });
});

// ─── Torrent: Add ────────────────────────────────────────────────────────────

app.post('/api/torrent', async (req, res) => {
    const { magnetURI, timeoutMs } = req.body;
    if (!magnetURI?.trim()) return res.status(400).json({ error: 'magnetURI required' });

    // Return existing if already active
    const existing = [...activeTorrents.values()].find(t => t._magnetURI === magnetURI);
    if (existing) return res.json(torrentPayload(existing));

    // Optional shorter wait for Instant play (bounded), default remains CONNECT_TIMEOUT.
    const wait = Number.isFinite(Number(timeoutMs))
        ? Math.max(5000, Math.min(120000, Math.round(Number(timeoutMs))))
        : CONNECT_TIMEOUT;
    try {
        const t = await addTorrentAsync(magnetURI, magnetURI, wait);
        autoSelectVideos(t);
        persistState();
        res.json(torrentPayload(t));
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/torrent/file', upload.single('torrent'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'no file uploaded' });
    try {
        const t = await addTorrentAsync(req.file.path);
        t._uploadedTorrentPath = req.file.path;
        autoSelectVideos(t);
        persistState();
        res.json(torrentPayload(t));
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ─── Torrent: Read ───────────────────────────────────────────────────────────

app.get('/api/torrents', (_req, res) =>
    res.json([...activeTorrents.values()].map(torrentPayload))
);

app.get('/api/torrent/:hash', (req, res) => {
    const t = activeTorrents.get(req.params.hash);
    if (!t) return res.status(404).json({ error: 'not found' });
    res.json(torrentPayload(t));
});

// ─── Torrent: Delete ─────────────────────────────────────────────────────────

app.delete('/api/torrent/:hash', async (req, res) => {
    const t = activeTorrents.get(req.params.hash);
    if (!t) return res.status(404).json({ error: 'not found' });

    const { deleteFiles } = req.body ?? {};
    if (deleteFiles) {
        // Trash individual downloaded files, not the whole directory
        for (const f of t.files) {
            const fp = path.join(DOWNLOADS_DIR, f.path);
            if (fs.existsSync(fp)) await trash(fp).catch(() => {});
        }
    }
    await new Promise(r => t.destroy({ destroyStore: false }, r));
    if (t._uploadedTorrentPath && fs.existsSync(t._uploadedTorrentPath)) {
        await trash(t._uploadedTorrentPath).catch(() => {});
    }

    activeTorrents.delete(t.infoHash);
    fileSelection.delete(t.infoHash);
    persistState();
    res.json({ ok: true });
});

app.delete('/api/torrents', async (req, res) => {
    const { deleteFiles } = req.body ?? {};
    for (const t of [...activeTorrents.values()]) {
        if (deleteFiles) {
            for (const f of t.files) {
                const fp = path.join(DOWNLOADS_DIR, f.path);
                if (fs.existsSync(fp)) await trash(fp).catch(() => {});
            }
        }
        await new Promise(r => t.destroy({ destroyStore: false }, r));
        if (t._uploadedTorrentPath && fs.existsSync(t._uploadedTorrentPath)) {
            await trash(t._uploadedTorrentPath).catch(() => {});
        }
    }
    activeTorrents.clear();
    fileSelection.clear();
    persistState();
    res.json({ ok: true });
});

// ─── Torrent: File Selection ─────────────────────────────────────────────────

app.post('/api/torrent/:hash/select', (req, res) => {
    const t = activeTorrents.get(req.params.hash);
    if (!t) return res.status(404).json({ error: 'not found' });

    const { indices } = req.body;
    if (!Array.isArray(indices)) return res.status(400).json({ error: 'indices[] required' });

    const sel = new Set(indices.filter(i => i >= 0 && i < t.files.length));
    fileSelection.set(t.infoHash, sel);
    t.files.forEach((f, i) => (sel.has(i) ? f.select() : f.deselect()));
    persistState();
    res.json({ ok: true, selected: sel.size });
});

app.patch('/api/torrent/:hash/file/:index', (req, res) => {
    const t = activeTorrents.get(req.params.hash);
    if (!t) return res.status(404).json({ error: 'not found' });

    const idx  = parseInt(req.params.index, 10);
    const file = t.files[idx];
    if (!file) return res.status(404).json({ error: 'file not found' });

    const { selected } = req.body;
    const sel = fileSelection.get(t.infoHash) ?? new Set();
    if (selected) { sel.add(idx); file.select(); }
    else          { sel.delete(idx); file.deselect(); }
    fileSelection.set(t.infoHash, sel);
    persistState();
    res.json({ ok: true });
});

// ─── Torrent: Stream / VLC / Download ────────────────────────────────────────

app.get('/api/torrent/:hash/stream/:index', async (req, res) => {
    const t = activeTorrents.get(req.params.hash);
    if (!t) return res.status(404).send('torrent not found');

    const idx  = parseInt(req.params.index, 10);
    const file = t.files[idx];
    if (!file) return res.status(404).send('file not found');

    // Auto-select if not already
    const sel = fileSelection.get(t.infoHash) ?? new Set();
    if (!sel.has(idx)) {
        sel.add(idx); file.select();
        fileSelection.set(t.infoHash, sel);
        persistState();
    }

    const srcPath = path.isAbsolute(file.path)
        ? file.path
        : path.join(DOWNLOADS_DIR, file.path);

    if (toMatroskaSafe(file.name)) {
        try {
            const mp4 = await ensureTranscoded(srcPath);
            const stat = fs.statSync(mp4);
            return streamRange(
                req, res, stat.size,
                (start, end) => start !== undefined
                    ? fs.createReadStream(mp4, { start, end })
                    : fs.createReadStream(mp4),
                'video/mp4'
            );
        } catch (e) {
            return res.status(503).send(e.message || 'Transcode failed');
        }
    }

    streamRange(
        req, res, file.length,
        (start, end) => start !== undefined
            ? file.createReadStream({ start, end })
            : file.createReadStream(),
        mimeFor(file.name)
    );
});

app.get('/api/torrent/:hash/vlc/:index', (req, res) => {
    const t = activeTorrents.get(req.params.hash);
    if (!t) return res.status(404).send('not found');
    const file = t.files[parseInt(req.params.index, 10)];
    if (!file) return res.status(404).send('not found');

    const base = `${req.protocol}://${req.get('host') ?? `${NETWORK_IP}:${PORT}`}`;
    sendM3U(res, file.name, `${base}/api/torrent/${t.infoHash}/stream/${req.params.index}`);
});

app.get('/api/torrent/:hash/download/:index', (req, res) => {
    const t = activeTorrents.get(req.params.hash);
    if (!t) return res.status(404).send('not found');
    const idx  = parseInt(req.params.index, 10);
    const file = t.files[idx];
    if (!file) return res.status(404).send('not found');

    res.setHeader('Content-Disposition', `attachment; filename="${safeFile(file.name)}"`);
    streamRange(
        req, res, file.length,
        (start, end) => start !== undefined
            ? file.createReadStream({ start, end })
            : file.createReadStream(),
        'application/octet-stream'
    );
});

// ─── Library: Read ───────────────────────────────────────────────────────────

app.get('/api/library', (_req, res) => {
    const entries = [...library.values()]
        .filter(e => fs.existsSync(e.fullPath))
        .map(e => {
            // Keep size in sync with disk (state may hold stale values).
            try {
                const st = fs.statSync(e.fullPath);
                if (st.size !== e.size) e.size = st.size;
            } catch {}
            return e;
        })
        .sort((a, b) => b.addedAt - a.addedAt);
    res.json(entries);
});

// ─── Library: Delete ─────────────────────────────────────────────────────────

app.delete('/api/library/:id', async (req, res) => {
    const e = library.get(req.params.id);
    if (!e) return res.status(404).json({ error: 'not found' });
    if (fs.existsSync(e.fullPath)) await trash(e.fullPath).catch(() => {});
    library.delete(req.params.id);
    persistState();
    res.json({ ok: true });
});

// ─── Library: Stream / VLC / Download ────────────────────────────────────────

app.get('/api/library/:id/stream', async (req, res) => {
    const e = library.get(req.params.id);
    if (!e || !fs.existsSync(e.fullPath)) return res.status(404).send('not found');

    let mp4 = e.fullPath;
    if (toMatroskaSafe(e.fullPath)) {
        try { mp4 = await ensureTranscoded(e.fullPath); }
        catch (err) { return res.status(503).send(err.message || 'Transcode failed'); }
    }
    const stat = fs.statSync(mp4);
    streamRange(
        req, res, stat.size,
        (start, end) => start !== undefined
            ? fs.createReadStream(mp4, { start, end })
            : fs.createReadStream(mp4),
        'video/mp4'
    );
});

app.get('/api/library/:id/vlc', (req, res) => {
    const e = library.get(req.params.id);
    if (!e) return res.status(404).send('not found');
    const base = `${req.protocol}://${req.get('host') ?? `${NETWORK_IP}:${PORT}`}`;
    sendM3U(res, e.name, `${base}/api/library/${e.id}/stream`);
});

app.get('/api/library/:id/download', (req, res) => {
    const e = library.get(req.params.id);
    if (!e || !fs.existsSync(e.fullPath)) return res.status(404).send('not found');

    const stat = fs.statSync(e.fullPath);
    res.setHeader('Content-Disposition', `attachment; filename="${safeFile(e.name)}"`);
    streamRange(
        req, res, stat.size,
        (start, end) => start !== undefined
            ? fs.createReadStream(e.fullPath, { start, end })
            : fs.createReadStream(e.fullPath),
        'application/octet-stream'
    );
});

// ─── Library: Subtitles ──────────────────────────────────────────────────────
app.get('/api/library/:id/subtitles', (req, res) => {
    const e = library.get(req.params.id);
    if (!e || !fs.existsSync(e.fullPath)) return res.status(404).send('not found');
    const dir = path.dirname(e.fullPath);
    const base = path.basename(e.fullPath, path.extname(e.fullPath)).toLowerCase();
    let files = [];
    try { files = fs.readdirSync(dir); } catch {}
    const subs = [];
    for (const f of files) {
        if (!isSubtitle(f)) continue;
        const stem = f.slice(0, -fileExt(f).length).toLowerCase();
        const norm = stem.replace(/[._-]+/g, ' ').trim();
        const baseNorm = base.replace(/[._-]+/g, ' ').trim();
        const baseRoot = baseNorm.split(/\s+(19|20)\d{2}\b/)[0].trim();
        // sidecar is a sibling of the video: startswith the video's basename, or shares the movie title
        if (stem.startsWith(base) || base.startsWith(stem) || (baseRoot.length > 2 && norm.startsWith(baseRoot))) {
            subs.push({ name: f, url: `/api/library/${req.params.id}/subtitle/${encodeURIComponent(f)}` });
        }
    }
    subs.sort((a, b) => a.name.localeCompare(b.name));
    res.json(subs);
});

app.get('/api/library/:id/subtitle/:file', (req, res) => {
    const e = library.get(req.params.id);
    if (!e || !fs.existsSync(e.fullPath)) return res.status(404).send('not found');
    const filePath = path.join(path.dirname(e.fullPath), decodeURIComponent(req.params.file));
    if (!fs.existsSync(filePath) || !isSubtitle(filePath)) return res.status(404).send('not found');
    const stat = fs.statSync(filePath);
    streamRange(req, res, stat.size,
        (start, end) => start !== undefined
            ? fs.createReadStream(filePath, { start, end })
            : fs.createReadStream(filePath),
        fileExt(filePath) === '.vtt' ? 'text/vtt' : 'application/x-subrip'
    );
});

// ─── Torrent: Subtitle ───────────────────────────────────────────────────────
app.get('/api/torrent/:hash/subtitle/:index', (req, res) => {
    const t = activeTorrents.get(req.params.hash);
    if (!t) return res.status(404).send('torrent not found');
    const idx = parseInt(req.params.index, 10);
    const file = t.files[idx];
    if (!file) return res.status(404).send('file not found');
    streamRange(
        req, res, file.length,
        (start, end) => start !== undefined
            ? file.createReadStream({ start, end })
            : file.createReadStream(),
        fileExt(file.name) === '.vtt' ? 'text/vtt' : 'application/x-subrip'
    );
});

// ─── Subtitles: Online Search (OpenSubtitles) + Torrent-Embedded ─────────────
// OpenSubtitles API v3: needs username + API key (free from opensubtitles.org).
// Set via /api/settings (subtitleApiKey / subtitleUsername) or OPSUB_USER/OPSUB_KEY env.

let opsubToken = null;
let opsubTokenExp = 0;
let opsubUsername = '';

async function opsubLogin() {
    const user = process.env.OPSUB_USER || settings.subtitleUsername || '';
    const pass = process.env.OPSUB_PASS || settings.subtitlePassword || '';
    const key  = process.env.OPSUB_KEY  || settings.subtitleApiKey  || '';
    if (!user || !pass || !key) return null;
    if (opsubToken && Date.now() < opsubTokenExp) return opsubToken;
    try {
        const rr = await fetch('https://api.opensubtitles.com/api/v1/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Api-Key': key,
                'User-Agent': 'Grand Cinema Subtitle Search'
            },
            body: JSON.stringify({ username: user, password: pass })
        });
        const data = await rr.json();
        if (data.token) {
            opsubToken = data.token;
            opsubUsername = user;
            opsubTokenExp = Date.now() + 30 * 60 * 1000;
            return opsubToken;
        }
    } catch (e) { /* ignore */ }
    return null;
}

async function searchOnlineSubtitles(query) {
    const token = await opsubLogin();
    if (!token || !query) return [];
    const run = async (q) => {
        const url = new URL('https://api.opensubtitles.com/api/v1/subtitles');
        url.searchParams.set('query', q);
        url.searchParams.set('languages', 'en');
        const rr = await fetch(url, {
            headers: {
                Authorization: 'Bearer ' + token,
                'Api-Key': settings.subtitleApiKey,
                'User-Agent': 'Grand Cinema Subtitle Search'
            }
        });
        if (!rr.ok) return [];
        const data = await rr.json();
        return data.data || [];
    };
    try {
        let subs = await run(query);
        // "Movie 1997" often yields nothing even though "Movie" has plenty of results.
        const stripped = query.replace(/\b(19|20)\d{2}\b/g, '').replace(/\s+/g, ' ').trim();
        if (!subs.length && stripped && stripped !== query) subs = await run(stripped);
        const seen = new Set();
        const rawList = [];
        for (const s of subs) {
            const attrs = s.attributes || {};
            const file = attrs.files?.[0] || {};
            const fileId = file.file_id;
            if (!fileId || seen.has(fileId)) continue;
            seen.add(fileId);
            const release = attrs.release || file.file_name || '';
            rawList.push({
                id: s.id || fileId,
                filename: file.file_name || release || 'subtitle.srt',
                release,
                language: String(attrs.language || 'en').toUpperCase(),
                url: attrs.url || null,
                source: 'online',
                fileId,
                downloads: attrs.download_count ?? 0,
                ratings: attrs.ratings ?? 0
            });
        }
        // Keep entries that actually mention the requested title (drops fuzzy misfires like
        // "Beverly Hills Family Robinson" when searching "Beverly Hills Ninja"), then put the
        // most-downloaded subtitle first so auto-selection picks a trusted file.
        const stop = new Set(['the', 'a', 'an', 'of', 'and', 'or', 'in', 'on', 'to', 'for', 'at', 'by', 'with', 'from', 'part', 'movie', 'film']);
        const tokens = String(query || '').toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9]+/)
            .filter(t => t && !/^(19|20)\d{2}$/.test(t) && !stop.has(t));
        const norm = (s) => ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
        let list = rawList;
        if (tokens.length) {
            const relevant = rawList.filter(o => {
                const hay = norm(o.release + ' ' + o.filename);
                return tokens.every(t => t.length <= 3 ? hay.includes(' ' + t + ' ') : hay.includes(t));
            });
            if (relevant.length) list = relevant;
        }
        list.sort((a, b) => (b.downloads || 0) - (a.downloads || 0) || String(a.filename).localeCompare(String(b.filename)));
        return list.slice(0, 20);
    } catch { return []; }
}

app.get('/api/subtitles/search', async (req, res) => {
    const q = (req.query.q || '').trim();
    const list = [];

    // 1) Online OpenSubtitles search (API key required)
    if (q) list.push(...await searchOnlineSubtitles(q));

    // 2) Embedded subtitles from active torrents
    for (const t of [...activeTorrents.values()]) {
        if (q && !t.name.toLowerCase().includes(q.toLowerCase())) continue;
        (t.files ?? []).map((f, i) => ({ f, i })).filter(({ f }) => isSubtitle(f.name)).forEach(({ f, i }) => {
            const langMatch = f.name.match(/\.([a-z]{2,3})(\.|$)/i);
            list.push({
                id: `${t.infoHash}:${i}`,
                filename: f.name,
                language: (langMatch ? langMatch[1] : 'eng').toUpperCase(),
                url: `/api/torrent/${t.infoHash}/subtitle/${i}`,
                source: 'embedded'
            });
        });
    }

    res.json(list);
});

// Fetch a download URL for an online OpenSubtitles subtitle (POST /download with file_id)
app.all('/api/subtitles/download-online', async (req, res) => {
    const fileId = req.query.fileId;
    if (!fileId) return res.status(400).json({ error: 'fileId required' });
    const token = await opsubLogin();
    if (!token) return res.status(500).json({ error: 'no API credentials' });
    try {
        const rr = await fetch('https://api.opensubtitles.com/api/v1/download', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + token,
                'Api-Key': settings.subtitleApiKey,
                'User-Agent': 'Grand Cinema Subtitle Search'
            },
            body: JSON.stringify({ file_id: Number(fileId) })
        });
        const data = await rr.json();
        if (rr.ok && data.link) return res.json({ url: data.link });
        res.status(400).json({ error: 'download failed', detail: data.message || data });
    } catch (e) {
        res.status(502).json({ error: 'download error: ' + e.message });
    }
});

// Decode subtitle bytes → UTF-8 string (handles BOMs & legacy Windows-1252 files)
function decodeSubtitleBuffer(buf) {
    if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf);
    if (buf.length >= 2 && buf[0] === 0xFE && buf[1] === 0xFF) return new TextDecoder('utf-16be').decode(buf);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
    catch { return new TextDecoder('windows-1252').decode(buf); }
}

// Proxy / normalize a subtitle download. Relative URLs are resolved locally.
app.get('/api/subtitles/download', async (req, res) => {
    let url = req.query.url;
    if (!url) return res.status(400).json({ error: 'url required' });
    url = String(url);
    if (url.startsWith('/')) url = `http://127.0.0.1:${PORT}${url}`;
    else if (!/^https?:\/\//i.test(url)) return res.status(400).json({ error: 'url must be http(s) or site-relative' });

    try {
        const rr = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' }
        });
        if (!rr.ok) return res.status(502).json({ error: `subtitle source returned ${rr.status}` });

        const buf = Buffer.from(await rr.arrayBuffer());
        const text = decodeSubtitleBuffer(buf);
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.send(text);
    } catch (e) {
        res.status(502).json({ error: 'subtitle download error: ' + e.message });
    }
});

// ═══════════════════════════════════════════════════════════════════════════════
// BOOT
// ═══════════════════════════════════════════════════════════════════════════════

app.listen(PORT, '0.0.0.0', async () => {
    console.log('\n🎬  GRAND CINEMA');
    console.log('══════════════════════════════════════════');
    console.log(`🌐  Network:  http://${NETWORK_IP}:${PORT}`);
    console.log(`💻  Local:    http://localhost:${PORT}`);
    console.log('');
    console.log('  ✦  Completed files auto-graduate to local library');
    console.log('  ✦  Torrent released when all selected files finish');
    console.log('  ✦  Existing downloads auto-scanned on startup');
    console.log('  ✦  Full range-request streaming for all devices');
    console.log('');

    await loadState();

    console.log(`📚  Library: ${library.size} file(s) ready`);
    console.log('✅  Ready\n');
});