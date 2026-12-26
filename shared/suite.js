/* ═══════════════════════════════════════════════════════════════════════════
   Movie Streaming Suite — shared UI runtime
   Icons, theme, top bar, toasts, confirm dialogs, formatting, API helper.
   Vanilla JS, no dependencies. Exposes window.Suite.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';

    /* ── Icons (Lucide-style, 24×24) ─────────────────────────────────────── */
    const ICONS = {
        play: '<path d="M7.5 4.8v14.4L19.5 12 7.5 4.8z" fill="currentColor" stroke="none"/>',
        pause: '<rect x="6" y="4.5" width="4.2" height="15" rx="1.3" fill="currentColor" stroke="none"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.3" fill="currentColor" stroke="none"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.3-3.3"/>',
        film: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7.5 4v16M16.5 4v16M3 9h4.5M3 15h4.5M16.5 9H21M16.5 15H21"/>',
        home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.2V20a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9.2"/>',
        zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
        download: '<path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5"/><path d="M4.5 19.5h15"/>',
        upload: '<path d="M12 16V4m0 0 4.5 4.5M12 4 7.5 8.5"/><path d="M4.5 19.5h15"/>',
        x: '<path d="M6 6l12 12M18 6 6 18"/>',
        sliders: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
        volume: '<path d="M4 9.5v5h3.5l4.5 4V5.5l-4.5 4H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/>',
        mute: '<path d="M4 9.5v5h3.5l4.5 4V5.5l-4.5 4H4z"/><path d="m16 9.5 5 5m0-5-5 5"/>',
        maximize: '<path d="M8.5 3.5h-5v5M15.5 3.5h5v5M8.5 20.5h-5v-5M15.5 20.5h5v-5"/>',
        minimize: '<path d="M3.5 8.5h5v-5M20.5 8.5h-5v-5M3.5 15.5h5v5M20.5 15.5h-5v5"/>',
        rccw: '<path d="M3.5 4.5v5h5"/><path d="M4 9.5a8.5 8.5 0 1 1 1.9 9"/>',
        rcw: '<path d="M20.5 4.5v5h-5"/><path d="M20 9.5a8.5 8.5 0 1 0-1.9 9"/>',
        cc: '<rect x="3" y="5" width="18" height="14" rx="3.2"/><path d="M10.2 10.1a2.4 2.4 0 1 0 0 3.8M17.2 10.1a2.4 2.4 0 1 0 0 3.8"/>',
        link: '<path d="M10.3 13.7a4.5 4.5 0 0 0 6.4 0l2.2-2.2a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M13.7 10.3a4.5 4.5 0 0 0-6.4 0l-2.2 2.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>',
        trash: '<path d="M4 7h16M9.5 7V4h5v3M6.5 7l.9 13h9.2l.9-13M10 11v5.5M14 11v5.5"/>',
        tv: '<rect x="3" y="4.5" width="18" height="12.5" rx="2.5"/><path d="M8 21h8M12 17v4"/>',
        clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.2V12l3.3 2"/>',
        users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.6 20c.6-3.4 3.1-5.5 6.4-5.5s5.8 2.1 6.4 5.5"/><path d="M16 4.9a3.4 3.4 0 0 1 0 6.2M18 14.9c2 .8 3.1 2.6 3.4 5.1"/>',
        check: '<path d="m4.5 12.5 5 5 10-11"/>',
        alert: '<path d="M12 3.5 2.7 19.5h18.6L12 3.5z"/><path d="M12 9.5v5M12 17.3h.01"/>',
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6h.01"/>',
        loader: '<path d="M12 3a9 9 0 1 0 9 9"/>',
        chevronRight: '<path d="m9 5.5 6.5 6.5L9 18.5"/>',
        chevronDown: '<path d="m5.5 9 6.5 6.5L18.5 9"/>',
        arrowLeft: '<path d="M20 12H4m0 0 6-6m-6 6 6 6"/>',
        refresh: '<path d="M20 11.5A8 8 0 1 0 17.7 17"/><path d="M20 4.5v7h-7"/>',
        folder: '<path d="M3 7.2A2.2 2.2 0 0 1 5.2 5h3.9l2 2.5h7.7A2.2 2.2 0 0 1 21 9.7v8.1A2.2 2.2 0 0 1 18.8 20H5.2A2.2 2.2 0 0 1 3 17.8V7.2z"/>',
        magnet: '<path d="M5 4.5h4.2v7.6a2.8 2.8 0 0 0 5.6 0V4.5H19v7.6a7 7 0 0 1-14 0V4.5z"/><path d="M5 8.5h4.2M14.8 8.5H19"/>',
        pip: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><rect x="12" y="11" width="7" height="5.5" rx="1.2" fill="currentColor" stroke="none"/>',
        timer: '<circle cx="12" cy="13.5" r="7.6"/><path d="M12 9.5v4l2.4 1.5M9.2 2.5h5.6"/>',
        globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.3 3 14.7 0 18M12 3c-3 3.3-3 14.7 0 18"/>',
        list: '<path d="M8.5 6H21M8.5 12H21M8.5 18H21M3.6 6h.01M3.6 12h.01M3.6 18h.01"/>',
        sparkles: '<path d="m11 3 1.7 4.8L17.5 9.5l-4.8 1.7L11 16l-1.7-4.8L4.5 9.5l4.8-1.7L11 3zM18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z"/>',
        eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
        shield: '<path d="M12 3 4.5 6v6c0 4.6 3.2 7.8 7.5 9 4.3-1.2 7.5-4.4 7.5-9V6L12 3z"/><path d="m9 12 2.2 2.2 4.3-4.2"/>',
        server: '<rect x="3" y="4" width="18" height="7" rx="2.2"/><rect x="3" y="13" width="18" height="7" rx="2.2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
        star: '<path d="m12 3.2 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9L12 3.2z"/>',
        external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M19 13.5V19a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 19V7a1.5 1.5 0 0 1 1.5-1.5H11"/>',
        wifi: '<path d="M2.5 9a14.5 14.5 0 0 1 19 0M5.7 12.4a10 10 0 0 1 12.6 0M8.8 15.7a5.3 5.3 0 0 1 6.4 0"/><path d="M12 19.2h.01"/>',
        subtitle: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.6"/><path d="M6.5 14.5h5M14 14.5h3.5M6.5 10.5h3M12 10.5h5.5"/>',
        zoomIn: '<rect x="2.5" y="5" width="19" height="14" rx="2.6"/><path d="M8 12h8M12 8v8"/>',
        zoomOut: '<rect x="2.5" y="5" width="19" height="14" rx="2.6"/><path d="M8 12h8"/>',
        history: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3.5V8h4.5"/><path d="M12 7.5V12l3.2 1.9"/>',
        chevronUp: '<path d="m5.5 15 6.5-6.5L18.5 15"/>',
        hardDrive: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 13h18"/><path d="M7 16.5h.01M10.5 16.5h.01"/>',
        trendingUp: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
        flame: '<path d="M12 3c.6 3.4 4.8 5.2 4.8 10.2A4.8 4.8 0 0 1 12 18a4.8 4.8 0 0 1-4.8-4.8c0-2 .9-3.5 2-4.7.3 1.5 1 2.4 2 2.9C11.6 8.7 11.6 5.6 12 3z"/><path d="M12 21a7 7 0 0 0 7-7"/>'
    };

    function icon(name, cls) {
        const body = ICONS[name] || '';
        return `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
    }

    /** Replace `<i data-ic="name" class="...">` placeholders with real SVGs. */
    function hydrateIcons(root) {
        (root || document).querySelectorAll('i[data-ic]').forEach(el => {
            const span = document.createElement('span');
            span.innerHTML = icon(el.dataset.ic, el.className || '');
            const svg = span.firstElementChild;
            el.replaceWith(svg);
        });
        renderSwitches();
    }

    /* ── Escape / formatting ─────────────────────────────────────────────── */
    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    function fmtBytes(b, digits) {
        if (!b || b < 0 || !isFinite(b)) return '0 B';
        const u = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.min(Math.floor(Math.log(b) / Math.log(1024)), u.length - 1);
        const n = b / 1024 ** i;
        return `${n.toFixed(digits ?? (i >= 3 ? 2 : i >= 2 ? 1 : 0))} ${u[i]}`;
    }
    const fmtSpeed = (bps) => (!bps || bps < 1 ? '0 B/s' : fmtBytes(bps, 1) + '/s');

    /** Seconds → "h:mm:ss" / "m:ss" */
    function fmtClock(sec) {
        if (sec == null || !isFinite(sec) || sec < 0) sec = 0;
        sec = Math.floor(sec);
        const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
        return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
    }

    function fmtDate(ms) {
        try { return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); }
        catch { return ''; }
    }

    /* ── Watch progress (Continue watching / Resume) ─────────────────────── */
    // Stored locally as { [key]: { t: secondsWatched, d: secondsDuration, at: ms } }.
    // Keys: "lib:<library id>" for saved movies, "t:<infoHash>:<fileIndex>" for streams.
    const WATCH_KEY = 'suite-watch-progress';
    function readWatch() {
        try {
            const o = JSON.parse(localStorage.getItem(WATCH_KEY) || '{}');
            return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
        } catch { return {}; }
    }
    function writeWatch(o) {
        try { localStorage.setItem(WATCH_KEY, JSON.stringify(o)); } catch {}
    }
    const progress = {
        keyFor(media) {
            if (!media) return '';
            if (media.kind === 'library') return media.id ? 'lib:' + media.id : '';
            if (media.hash) return 't:' + media.hash + ':' + media.index;
            return '';
        },
        all() { return readWatch(); },
        get(key) {
            if (!key) return null;
            const p = readWatch()[key];
            return p && p.d > 0 && p.t > 0 ? p : null;
        },
        /** Save a position. Near the end (last 12s) or before 5s is treated as done / not started. */
        set(key, t, d) {
            if (!key || !isFinite(t) || !isFinite(d) || d <= 0) return;
            const o = readWatch();
            if (t >= d - 12) { if (key in o) { delete o[key]; writeWatch(o); } return; }
            if (t < 5) return;
            o[key] = { t: Math.round(t), d: Math.round(d), at: Date.now() };
            const keys = Object.keys(o);
            if (keys.length > 80) keys.sort((a, b) => (o[a].at || 0) - (o[b].at || 0)).slice(0, keys.length - 80).forEach(k => delete o[k]);
            writeWatch(o);
        },
        clear(key) {
            if (!key) return;
            const o = readWatch();
            if (key in o) { delete o[key]; writeWatch(o); }
        },
        ratio(p) { return p && p.d > 0 ? Math.max(0, Math.min(1, p.t / p.d)) : 0; },
        isInProgress(p, minT) { return !!(p && p.d > 60 && p.t >= (minT ?? 10) && p.t < p.d - 20); }
    };

    /* ── Ambient glow, scroll-aware top bar, back-to-top ─────────────────── */
    function initAmbient() {
        if (document.querySelector('.ambient')) return;
        const d = document.createElement('div');
        d.className = 'ambient';
        d.setAttribute('aria-hidden', 'true');
        d.innerHTML = '<i></i><i></i>';
        document.body.insertBefore(d, document.body.firstChild);
    }
    function initScrollChrome() {
        const bar = document.querySelector('.topbar');
        if (bar) {
            const onScroll = () => bar.classList.toggle('scrolled', window.scrollY > 6);
            window.addEventListener('scroll', onScroll, { passive: true });
            onScroll();
        }
        if (document.querySelector('.to-top')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'to-top';
        btn.setAttribute('aria-label', 'Back to top');
        btn.title = 'Back to top';
        btn.innerHTML = icon('chevronUp');
        document.body.appendChild(btn);
        let raf = 0;
        const update = () => { raf = 0; btn.classList.toggle('show', window.scrollY > 620); };
        window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
        update();
        btn.addEventListener('click', () => {
            const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        });
    }

    /* ── Filename intelligence ───────────────────────────────────────────── */
    const TOKENS = {
        quality: /\b(2160p|1080p|1080i|720p|576p|480p|4k|uhd)\b/i,
        source: /\b(bluray|blu-ray|brrip|bdrip|remux|web-dl|webdl|webrip|hdtv|dvdrip|hdrip|dvdscr|camrip|hdcam|ts|tc)\b/i,
        codec: /\b(x265|x264|h\.?265|h\.?264|hevc|avc|av1|xvid|divx|10bit|8bit)\b/i,
        audio: /\b(dts-hd|dts|truehd|atmos|ddp?\s?5\.1|dd5\.1|ac3|aac|mp3|flac|5\.1|7\.1|2\.0)\b/i
    };

    /**
     * Turn a raw release filename into display metadata.
     * "The.Blues.Brothers.1980.1080p.BrRip.x264.bitloks.YIFY.mp4"
     *   → { title: "The Blues Brothers", year: 1980, quality: "1080p", source: "BrRip", codec: "x264", ... }
     */
    function parseMediaName(name) {
        let s = String(name || '').replace(/\.[a-z0-9]{2,5}$/i, '');
        s = s.replace(/^www\.[a-z0-9.-]+[\s._-]+/i, '');
        s = s.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();

        const mYear = s.match(/\b(19\d{2}|20\d{2})\b/);
        const mQual = s.match(TOKENS.quality);
        const mSrc = s.match(TOKENS.source);
        const mCodec = s.match(TOKENS.codec);
        const mAudio = s.match(TOKENS.audio);
        const mEp = s.match(/\bS(\d{1,2})E(\d{1,3})\b/i);

        const cuts = [mYear, mQual, mSrc, mCodec, mAudio, mEp].filter(Boolean).map(m => m.index);
        let title = cuts.length ? s.slice(0, Math.min(...cuts)) : s;
        if (!cuts.length) title = s.replace(/\s+-\s+[^-]+$/, ''); // trailing "-GROUP"
        title = title.replace(/[[\](){}]/g, ' ').replace(/\s*[-–—:]\s*$/, '').replace(/\s+/g, ' ').trim();
        if (title && title === title.toLowerCase()) title = title.replace(/\b\w/g, c => c.toUpperCase());
        if (title && title === title.toUpperCase() && title.length > 3) title = title.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

        const cap = (m) => (m ? m[0].replace(/\b(bluray|webrip|hdtv|dvdrip|hdrip|webdl|brrip|bdrip|remux)\b/gi, w => {
            const map = { bluray: 'BluRay', brrip: 'BrRip', bdrip: 'BDRip', webrip: 'WEBRip', webdl: 'WEB-DL', hdtv: 'HDTV', dvdrip: 'DVDRip', hdrip: 'HDRip', remux: 'REMUX' };
            return map[w.toLowerCase()] || w;
        }) : '');
        const normQuality = (m) => {
            if (!m) return '';
            const t = m[1].toUpperCase();
            if (t === '4K' || t === 'UHD') return '4K';
            return m[1].toLowerCase().replace(/^4k$/, '4K');
        };
        const normCodec = (m) => {
            if (!m) return '';
            const c = m[1].toLowerCase();
            if (c === 'h264' || c === 'h.264') return 'H.264';
            if (c === 'h265' || c === 'h.265') return 'H.265';
            if (c === 'hevc' || c === 'avc' || c === 'av1') return c.toUpperCase();
            if (c === 'x264' || c === 'x265' || c === 'xvid' || c === 'divx') return c;
            if (c === '10bit') return '10-bit';
            if (c === '8bit') return '8-bit';
            return m[1];
        };

        return {
            title: title || s || 'Untitled',
            year: mYear ? Number(mYear[1]) : null,
            quality: normQuality(mQual),
            source: cap(mSrc),
            codec: normCodec(mCodec),
            audio: mAudio ? mAudio[1].toUpperCase() : '',
            episode: mEp ? mEp[0].toUpperCase() : '',
            clean: [title || s].filter(Boolean).join(' ')
        };
    }

    /** Query string for subtitle search from a filename. */
    function cleanQuery(name) {
        const p = parseMediaName(name);
        return [p.title, p.year || ''].filter(Boolean).join(' ').trim();
    }

    /* ── Deterministic poster art ────────────────────────────────────────── */
    function hashStr(s) {
        let h = 2166136261;
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
        return h >>> 0;
    }
    // A small curated set of rich, warm poster palettes (hue pairs) so every
    // card looks like it belongs on the same shelf.
    const POSTER_PALETTES = [
        [352, 24], [16, 42], [38, 8], [282, 328], [196, 168],
        [168, 204], [330, 14], [8, 36], [218, 262], [122, 162]
    ];
    function posterArt(seed) {
        const h = hashStr(String(seed || 'film'));
        const [hue, hue2] = POSTER_PALETTES[h % POSTER_PALETTES.length];
        const lift = 54 + (h >> 7) % 8;
        const deep = 22 + (h >> 11) % 6;
        return {
            hue,
            style: `background: radial-gradient(115% 95% at 16% 4%, hsl(${hue} 92% ${lift}% / .96), transparent 56%), radial-gradient(95% 85% at 92% 102%, hsl(${hue2} 88% 52% / .9), transparent 62%), linear-gradient(155deg, hsl(${hue} 58% ${deep}%) 0%, hsl(${hue2} 52% ${Math.max(10, deep - 8)}%) 58%, hsl(${hue} 46% 8%) 100%);`
        };
    }

    /* ── URL helpers (work behind hub proxy AND on direct ports) ─────────── */
    function urls() {
        const proto = location.protocol, host = location.hostname, port = location.port;
        const directCinema = port === '5555', directFinder = port === '8765';
        const hub = (directCinema || directFinder) ? `${proto}//${host}:9532/` : '/';
        return {
            hub,
            gallery: hub + 'gallery/',
            cinema: directCinema ? '/' : directFinder ? `${proto}//${host}:5555/` : '/cinema/',
            finder: directFinder ? '/' : directCinema ? `${proto}//${host}:8765/` : '/finder/'
        };
    }
    const withQs = (base, qs) => qs ? base + (base.includes('?') ? '&' : '?') + qs : base;

    /* ── Theme ───────────────────────────────────────────────────────────── */
    const THEMES = [
        { id: 'light', label: 'Warm' },
        { id: 'dark', label: 'Cocoa' },
        { id: 'cinema', label: 'Cinema red' }
    ];
    const THEME_KEY = 'suite-theme';

    function readTheme() {
        try { const t = localStorage.getItem(THEME_KEY); return THEMES.some(x => x.id === t) ? t : 'light'; }
        catch { return 'light'; }
    }
    function syncSwitches() {
        const t = document.documentElement.getAttribute('data-theme') || 'light';
        document.querySelectorAll('[data-theme-btn]').forEach(b => {
            const on = b.dataset.themeBtn === t;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }
    function setTheme(t) {
        if (!THEMES.some(x => x.id === t)) t = 'light';
        document.documentElement.setAttribute('data-theme', t);
        try { localStorage.setItem(THEME_KEY, t); } catch {}
        syncSwitches();
    }
    function renderSwitches() {
        document.querySelectorAll('[data-theme-switch]').forEach(el => {
            if (el.dataset.ready) return;
            el.dataset.ready = '1';
            el.innerHTML = THEMES.map(t => `<button type="button" class="theme-dot" data-theme-btn="${t.id}" title="${t.label} theme" aria-label="${t.label} theme"></button>`).join('');
            el.addEventListener('click', (e) => {
                const b = e.target.closest('[data-theme-btn]');
                if (b) setTheme(b.dataset.themeBtn);
            });
        });
        syncSwitches();
    }
    // Apply saved theme as early as possible.
    document.documentElement.setAttribute('data-theme', readTheme());

    /* ── Shared chrome: top bar + footer ─────────────────────────────────── */
    function topbar(opts) {
        const o = opts || {};
        const u = urls();
        const pill = (key, href, ic, label) =>
            `<a class="nav-pill${o.active === key ? ' active' : ''}" href="${href}"${o.active === key ? ' aria-current="page"' : ''}><i data-ic="${ic}"></i><span>${label}</span></a>`;
        return `<div class="topbar-inner">
            <a class="brand" href="${u.hub}" aria-label="Movie Night home">
                <span class="brand-mark"><i data-ic="${o.mark || 'play'}"></i></span>
                <span class="brand-name">${esc(o.brand || 'Movie Night')}</span>
                ${o.tag ? `<span class="brand-tag hide-sm">${esc(o.tag)}</span>` : ''}
            </a>
            <nav class="nav-pills" aria-label="Primary navigation">
                ${pill('home', u.hub, 'home', 'Home')}
                ${pill('gallery', u.gallery, 'sparkles', 'Gallery')}
                ${pill('cinema', u.cinema, 'film', 'Movies')}
                ${pill('finder', u.finder, 'search', 'Find')}
            </nav>
            <div class="topbar-spacer"></div>
            ${o.center || ''}
            ${o.actions ? `<div class="topbar-actions">${o.actions}</div>` : ''}
            <div class="theme-switch" data-theme-switch role="group" aria-label="Color theme"></div>
        </div>`;
    }

    function footer(extra) {
        const u = urls();
        return `<div class="suite-footer">
            <div><span class="foot-dot"></span><b>Movie Night</b> — private, local, yours. ${extra || ''}</div>
            <div class="foot-links">
                <a href="${u.hub}">Home</a>
                <a href="${u.gallery}">Gallery</a>
                <a href="${u.cinema}">Movies</a>
                <a href="${u.finder}">Find a Movie</a>
            </div>
        </div>`;
    }

    /* ── Toasts ──────────────────────────────────────────────────────────── */
    function toast(msg, type, ms) {
        type = type || 'info';
        let wrap = document.querySelector('.toast-wrap');
        if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; wrap.setAttribute('role', 'status'); wrap.setAttribute('aria-live', 'polite'); document.body.appendChild(wrap); }
        const el = document.createElement('div');
        el.className = 'toast ' + type;
        const ttl = ms ?? (type === 'error' ? 5200 : 3200);
        el.style.setProperty('--ttl', ttl + 'ms');
        el.innerHTML = `${icon(type === 'success' ? 'check' : type === 'error' ? 'alert' : 'info')}<span>${esc(msg)}</span>`;
        wrap.appendChild(el);
        setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 220); }, ttl);
        return el;
    }

    /* ── Confirm dialog ──────────────────────────────────────────────────── */
    function confirmDialog(opts) {
        const o = Object.assign({ title: 'Are you sure?', message: '', confirmText: 'Confirm', cancelText: 'Cancel', danger: false }, opts || {});
        return new Promise(resolve => {
            const d = document.createElement('dialog');
            d.className = 'sheet';
            d.innerHTML = `<div class="sheet-card" style="max-width:430px">
                <div class="sheet-head">
                    <div><div class="sheet-title">${esc(o.title)}</div>${o.message ? `<div class="sheet-sub">${esc(o.message)}</div>` : ''}</div>
                    <button type="button" class="sheet-close" data-act="cancel" aria-label="Close"><i data-ic="x"></i></button>
                </div>
                <div class="sheet-actions">
                    <button type="button" class="btn btn-soft" data-act="cancel">${esc(o.cancelText)}</button>
                    <button type="button" class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" data-act="ok">${esc(o.confirmText)}</button>
                </div>
            </div>`;
            document.body.appendChild(d);
            hydrateIcons(d);
            let done = false;
            const close = (val) => { if (done) return; done = true; try { d.close(); } catch {} d.remove(); resolve(val); };
            d.addEventListener('click', e => { if (e.target === d) close(false); const b = e.target.closest('[data-act]'); if (b) close(b.dataset.act === 'ok'); });
            d.addEventListener('cancel', e => { e.preventDefault(); close(false); });
            d.showModal();
            d.querySelector('[data-act="ok"]').focus();
        });
    }

    /* ── API helper ──────────────────────────────────────────────────────── */
    async function api(path, opts) {
        const o = Object.assign({ method: 'GET' }, opts || {});
        const init = { method: o.method, signal: o.signal, headers: Object.assign({}, o.headers || {}) };
        if (o.body !== undefined) {
            if (o.body instanceof FormData) init.body = o.body;
            else { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(o.body); }
        }
        let res;
        try { res = await fetch(path, init); }
        catch (e) { if (e && e.name === 'AbortError') throw e; throw new Error('Cannot reach the server — is the service running?'); }
        const ct = res.headers.get('content-type') || '';
        let data = null;
        if (ct.includes('application/json')) data = await res.json().catch(() => null);
        else data = await res.text().catch(() => '');
        if (!res.ok) {
            const detail = data && typeof data === 'object' ? (data.error || data.message) : (typeof data === 'string' && data.length < 200 ? data : '');
            const err = new Error(detail || `Request failed (${res.status})`);
            err.status = res.status;
            throw err;
        }
        return data;
    }

    /* ── Clipboard ───────────────────────────────────────────────────────── */
    async function copyText(text) {
        try { await navigator.clipboard.writeText(text); return true; }
        catch {
            try {
                const ta = document.createElement('textarea');
                ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
                document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
            } catch { return false; }
        }
    }

    function debounce(fn, ms) {
        let t; return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), ms); };
    }

    const onReady = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());

    window.Suite = {
        icon, hydrateIcons, esc,
        fmtBytes, fmtSpeed, fmtClock, fmtDate,
        parseMediaName, cleanQuery, hashStr, posterArt,
        urls, withQs,
        THEMES, readTheme, setTheme, renderSwitches,
        topbar, footer,
        toast, confirm: confirmDialog, api, copyText, debounce, onReady,
        progress
    };

    // Hydrate whatever is already in the DOM once ready.
    onReady(() => { initAmbient(); hydrateIcons(document); initScrollChrome(); });
})();
