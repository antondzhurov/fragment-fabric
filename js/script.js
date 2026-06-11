// ===========================
// Preloader / Loading Screen
// Waits for the hero background video to buffer, showing real progress,
// then reveals the site. Has backstops so it never hangs.
// ===========================
(function initPreloader() {
    const preloader = document.getElementById('preloader');
    if (!preloader) return;
    const numEl = document.getElementById('preloaderNum');
    const fill = preloader.querySelector('.preloader-bar-fill');
    const video = document.querySelector('.hero-video');
    let done = false;
    let displayed = 0;

    function setPercent(p) {
        p = Math.max(0, Math.min(100, Math.round(p)));
        if (numEl) numEl.textContent = p;
        if (fill) fill.style.width = p + '%';
    }

    function bufferedFraction() {
        if (!video || !video.duration || !isFinite(video.duration)) return 0;
        try {
            if (video.buffered && video.buffered.length) {
                return Math.min(1, video.buffered.end(video.buffered.length - 1) / video.duration);
            }
        } catch (e) {}
        return 0;
    }

    function finish() {
        if (done) return;
        done = true;
        setPercent(100);
        setTimeout(() => {
            preloader.classList.add('preloader-hidden');
            document.body.classList.add('loaded');
            if (video) { try { video.currentTime = 0; video.play(); } catch (e) {} }
        }, 400);
    }

    // Smoothly reflect real buffered progress; finish when (almost) fully loaded
    const ticker = setInterval(() => {
        if (done) { clearInterval(ticker); return; }
        const target = Math.round(bufferedFraction() * 100);
        if (target > displayed) displayed = Math.min(target, 99);
        setPercent(displayed);
        if (bufferedFraction() >= 0.995) finish();
    }, 120);

    if (video) {
        video.addEventListener('canplaythrough', finish, { once: true });
        video.addEventListener('error', finish, { once: true }); // don't hang on a bad/missing video
        if (video.readyState >= 4) finish();
    } else {
        finish();
    }

    // Hard cap so the loader never hangs (e.g. very slow connection / blocked video)
    setTimeout(finish, 25000);
})();

// ===========================
// Animated tile mask over the hero video
// Tiles get a varied dark colour + opacity; several random tiles fade to
// fully transparent (revealing the video) and the set shifts over time.
// ===========================
(function initVideoGrid() {
    const grid = document.getElementById('videoGrid');
    if (!grid) return;
    const TILE = 352; // target tile size in px (large chunky tiles)
    // Tile palette (used across the whole grid)
    const PALETTE = ['#ff8a65', '#ffd54f', '#4db6ac', '#263238', '#fafafa'];
    const DARK = '#263238'; // readable panel colour for settled elements
    const SPLIT = 0.5; // fraction of width: left of this = reveal zone
    let tiles = [];
    let leftTiles = []; // indices eligible to reveal the video
    let cols = 0, rows = 0;
    let settled = false;

    function build() {
        // at least 10 columns and 6 rows on any resolution (more on large screens)
        cols = Math.max(10, Math.ceil(window.innerWidth / TILE));
        rows = Math.max(6, Math.ceil(window.innerHeight / TILE));
        grid.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
        grid.style.gridTemplateRows = 'repeat(' + rows + ', 1fr)';
        grid.innerHTML = '';
        tiles = [];
        leftTiles = [];
        const total = cols * rows;
        for (let i = 0; i < total; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const xFrac = (col + 0.5) / cols;
            const yFrac = (row + 0.5) / rows;
            const isLeft = xFrac < SPLIT;

            const t = document.createElement('div');
            t.className = 'grid-tile';
            t.style.backgroundColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
            if (isLeft) {
                // ~25% fully solid colour blocks, the rest medium/translucent
                t.dataset.base = Math.random() < 0.4 ? '1' : (0.45 + Math.random() * 0.35).toFixed(2);
                leftTiles.push(i);
            } else {
                t.dataset.base = Math.random() < 0.4 ? '1' : (0.35 + Math.random() * 0.45).toFixed(2);
            }
            t.style.opacity = t.dataset.base;
            grid.appendChild(t);
            tiles.push(t);
        }
        placeLogo();
        positionLangSwitch();
    }

    // centre the language switch inside the top-right grid tile
    function positionLangSwitch() {
        const ls = document.getElementById('langSwitch');
        if (!ls || !tiles.length) return;
        const t = tiles[cols - 1]; // top row, last column
        if (!t) return;
        const r = t.getBoundingClientRect();
        ls.style.left = (r.left + r.width / 2) + 'px';
        ls.style.top = (r.top + r.height / 2) + 'px';
        ls.style.right = 'auto';
        ls.style.transform = 'translate(-50%, -50%)';
    }

    // position the 4 logo groups, each centred in a left-column tile (rows 0-3)
    // (the tiles stay random/animated during the video; darkened only on settle)
    function placeLogo() {
        const groups = document.querySelectorAll('.logo-group');
        if (!groups.length || !tiles.length) return;
        groups.forEach((g, k) => {
            const t = tiles[k * cols]; // column 0, row k
            if (!t) { g.style.display = 'none'; return; }
            g.style.display = 'grid';
            const r = t.getBoundingClientRect();
            g.style.left = r.left + 'px';
            g.style.top = r.top + 'px';
            g.style.width = r.width + 'px';
            g.style.height = r.height + 'px';
            g.style.fontSize = Math.round(r.height * 0.34) + 'px';
        });
    }

    // darken the tiles behind the logo so the white letters read (used on settle)
    function darkenLogoTiles() {
        const groups = document.querySelectorAll('.logo-group');
        for (let k = 0; k < groups.length; k++) {
            const t = tiles[k * cols];
            if (!t) continue;
            t.style.backgroundColor = DARK;
            t.style.opacity = '1';
            t.dataset.base = '1';
        }
    }

    function shuffle() {
        // restore every tile to its own base opacity...
        for (let i = 0; i < tiles.length; i++) tiles[i].style.opacity = tiles[i].dataset.base;
        // ...then clear several random LEFT tiles so the video shows through behind the logo
        if (!leftTiles.length) return;
        const n = Math.max(3, Math.round(leftTiles.length * 0.18));
        const picked = new Set();
        let guard = 0;
        while (picked.size < n && guard++ < 500) {
            picked.add(leftTiles[Math.floor(Math.random() * leftTiles.length)]);
        }
        picked.forEach(i => { tiles[i].style.opacity = '0'; });
    }

    let shuffleTimer = null;

    function startShuffle() {
        stopShuffle();
        shuffle();
        shuffleTimer = setInterval(shuffle, 2400);
    }
    function stopShuffle() {
        if (shuffleTimer) { clearInterval(shuffleTimer); shuffleTimer = null; }
    }

    // --- Settle: when the video ends, place each UI element centred in a tile ---
    function nearestTile(xFrac, yFrac, used) {
        let best = -1, bestD = Infinity;
        for (let i = 0; i < tiles.length; i++) {
            if (used.has(i)) continue;
            const col = i % cols, row = Math.floor(i / cols);
            const tx = (col + 0.5) / cols, ty = (row + 0.5) / rows;
            const d = (tx - xFrac) * (tx - xFrac) + (ty - yFrac) * (ty - yFrac);
            if (d < bestD) { bestD = d; best = i; }
        }
        return best;
    }

    function isLightColor(color) {
        // element.style.backgroundColor comes back as "rgb(r, g, b)"
        const m = (color || '').match(/\d+/g);
        if (!m || m.length < 3) return false;
        const r = +m[0], g = +m[1], b = +m[2];
        return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
    }

    // element -> approximate target position (fraction of viewport)
    function targetList() {
        return [
            { el: document.getElementById('n-work'),               x: 0.34, y: 0.10 },
            { el: document.getElementById('n-ab'),                 x: 0.88, y: 0.10 },
            { el: document.querySelector('.hero-meta-location'),   x: 0.12, y: 0.88 },
            { el: document.querySelector('.nav-contact-btn'),      x: 0.88, y: 0.88 }
        ];
    }

    // approximate target for each service NAME tile (media fills the tile to the right).
    // spread across different columns AND rows so the services don't stack together.
    const SVC_POS = [
        { x: 0.22, y: 0.24 },
        { x: 0.44, y: 0.44 },
        { x: 0.22, y: 0.64 },
        { x: 0.44, y: 0.84 }
    ];

    // nearest free tile whose RIGHT neighbour is also free (name in i, media in i+1)
    function nearestPair(xFrac, yFrac, used) {
        let best = -1, bd = Infinity;
        for (let i = 0; i < tiles.length; i++) {
            const col = i % cols;
            if (col >= cols - 1) continue;          // need a right neighbour
            if (used.has(i) || used.has(i + 1)) continue;
            const tx = (col + 0.5) / cols, ty = (Math.floor(i / cols) + 0.5) / rows;
            const d = (tx - xFrac) * (tx - xFrac) + (ty - yFrac) * (ty - yFrac);
            if (d < bd) { bd = d; best = i; }
        }
        return best;
    }

    // place each element centred on a chosen tile (reused on resize)
    function placeElements() {
        // freeze the mosaic at its base state (no transparent reveals)
        for (let i = 0; i < tiles.length; i++) tiles[i].style.opacity = tiles[i].dataset.base;

        const used = new Set();
        targetList().forEach(t => {
            if (!t.el) return;
            const idx = nearestTile(t.x, t.y, used);
            if (idx < 0) return;
            used.add(idx);
            const tile = tiles[idx];
            // if the chosen tile is light, darken it so the element stays readable
            if (isLightColor(tile.style.backgroundColor || '')) {
                tile.style.backgroundColor = DARK;
            }
            tile.style.opacity = '1'; // solid panel behind the element
            tile.classList.add('grid-tile-host');

            // centre the element on the tile via CSS vars (the .settled-el rule
            // applies them with !important so the 28k layout rules can't win)
            const r = tile.getBoundingClientRect();
            const el = t.el;
            el.style.setProperty('--sx', (r.left + r.width / 2) + 'px');
            el.style.setProperty('--sy', (r.top + r.height / 2) + 'px');
            el.classList.add('settled-el');
        });

        // Hero text -> centred inside the right-middle block (the two rightmost
        // columns), vertically centred. Darken exactly those tiles so the text
        // sits perfectly centred on its dark panel.
        const hero = document.querySelector('.hero-content');
        if (hero) {
            const cStart = Math.max(0, cols - 2); // two rightmost columns
            // horizontal centre of that column block
            const blockLeft = (cStart / cols) * window.innerWidth;
            const sx = (blockLeft + window.innerWidth) / 2;
            const sy = window.innerHeight * 0.5;

            hero.classList.add('settled-el', 'settled-hero');
            hero.style.setProperty('--sx', sx + 'px');
            hero.style.setProperty('--sy', sy + 'px');

            // darken the right-column tiles that the text vertically overlaps
            const hr = hero.getBoundingClientRect();
            const top = sy - hr.height / 2, bot = sy + hr.height / 2;
            for (let i = 0; i < tiles.length; i++) {
                const c = i % cols;
                if (c < cStart) continue;
                const tr = tiles[i].getBoundingClientRect();
                if (tr.bottom > top && tr.top < bot) {
                    tiles[i].style.backgroundColor = DARK;
                    tiles[i].style.opacity = '1';
                    tiles[i].classList.add('grid-tile-host');
                    used.add(i); // keep services off the hero-text tiles
                }
            }
        }

        // Services: the NAME sits centred in a tile, its MEDIA fills the tile to the right
        const svcNames = document.querySelectorAll('.hero-service');
        const svcMedia = document.querySelectorAll('.svc-media');
        svcNames.forEach((nameEl, i) => {
            const p = SVC_POS[i % SVC_POS.length];
            const idx = nearestPair(p.x, p.y, used);
            if (idx < 0) return;
            used.add(idx); used.add(idx + 1);

            // name tile (darkened for readability)
            const nameTile = tiles[idx];
            nameTile.style.backgroundColor = DARK;
            nameTile.style.opacity = '1';
            nameTile.classList.add('grid-tile-host');
            const nr = nameTile.getBoundingClientRect();
            nameEl.style.setProperty('--sx', (nr.left + nr.width / 2) + 'px');
            nameEl.style.setProperty('--sy', (nr.top + nr.height / 2) + 'px');
            nameEl.classList.add('settled-el');

            // media fills the right-neighbour tile (1 square by default)
            const media = svcMedia[i];
            const mediaTile = tiles[idx + 1];
            if (media && mediaTile) {
                mediaTile.classList.add('grid-tile-host');
                const mr = mediaTile.getBoundingClientRect();
                media.classList.remove('svc-media-expanded');
                media.style.left = mr.left + 'px';
                media.style.top = mr.top + 'px';
                media.style.width = mr.width + 'px';
                media.style.height = mr.height + 'px';
                media.dataset.bx = mr.left;
                media.dataset.by = mr.top;
                media.dataset.bw = mr.width;
                media.dataset.bh = mr.height;

                // hover -> grid-aligned 3x2 block (6 tiles) containing the media
                const mc = (idx + 1) % cols, mrow = Math.floor((idx + 1) / cols);
                const eCol = Math.max(0, Math.min(mc, cols - 3));
                const eRow = Math.max(0, Math.min((mrow + 1 < rows) ? mrow : mrow - 1, rows - 2));
                const tl = tiles[eRow * cols + eCol];
                const br = tiles[(eRow + 1) * cols + (eCol + 2)];
                if (tl && br) {
                    const tr = tl.getBoundingClientRect(), brr = br.getBoundingClientRect();
                    media.dataset.ex = tr.left;
                    media.dataset.ey = tr.top;
                    media.dataset.ew = brr.right - tr.left;
                    media.dataset.eh = brr.bottom - tr.top;
                }
                if (window.scaleSvcFrame) window.scaleSvcFrame(media); // fit live-site iframe

                // pre-compute the 2-tile info-panel rect (the name tile + its left
                // neighbour) shown beside the clean 6-tile media on hover
                {
                    const nameCol = idx % cols;
                    const leftIdx = (nameCol >= 1) ? idx - 1 : idx;
                    const t1 = tiles[leftIdx].getBoundingClientRect();
                    const t2 = nameTile.getBoundingClientRect();
                    media.dataset.ix = t1.left;
                    media.dataset.iy = t1.top;
                    media.dataset.iw = t2.right - t1.left;
                    media.dataset.ih = t1.height;
                }
                media.classList.add('svc-media-shown');
            }
        });
    }

    function settle() {
        if (settled) return;
        settled = true;
        stopShuffle();
        placeElements();
        darkenLogoTiles();
        document.body.classList.add('hero-settled');
    }

    // --- expose the palette colour of the tile under the cursor (its own colour) ---
    window.heroCursorColorAt = function (x, y) {
        if (!tiles.length || !cols || !rows) return null;
        const c = Math.min(cols - 1, Math.max(0, Math.floor(x / (window.innerWidth / cols))));
        const r = Math.min(rows - 1, Math.max(0, Math.floor(y / (window.innerHeight / rows))));
        const t = tiles[r * cols + c];
        return t ? t.style.backgroundColor : null; // always a palette colour
    };

    // highlight (light) the grid squares behind an element, restoring on leave
    window.heroHighlight = function (el, on) {
        if (!tiles.length || !el) return;
        const r = el.getBoundingClientRect();
        for (let i = 0; i < tiles.length; i++) {
            const t = tiles[i];
            const tr = t.getBoundingClientRect();
            if (!(tr.right > r.left && tr.left < r.right && tr.bottom > r.top && tr.top < r.bottom)) continue;
            if (on) {
                if (t.dataset.prevBg === undefined) {
                    t.dataset.prevBg = t.style.backgroundColor;
                    t.dataset.prevOp = t.style.opacity;
                }
                t.style.backgroundColor = '#fafafa';
                t.style.opacity = '1';
            } else if (t.dataset.prevBg !== undefined) {
                t.style.backgroundColor = t.dataset.prevBg;
                t.style.opacity = t.dataset.prevOp;
                delete t.dataset.prevBg;
                delete t.dataset.prevOp;
            }
        }
    };

    build();
    startShuffle();

    const video = document.querySelector('.hero-video');
    if (video) {
        video.addEventListener('ended', settle, { once: true });
    } else {
        settle();
    }

    let rt;
    window.addEventListener('resize', () => {
        clearTimeout(rt);
        rt = setTimeout(() => {
            if (settled) {
                // rebuild the grid for the new size, then re-place the elements
                document.querySelectorAll('.grid-tile-host').forEach(h => h.classList.remove('grid-tile-host'));
                build();
                placeElements();
                darkenLogoTiles();
            } else {
                build();
                shuffle();
            }
        }, 250);
    });
})();

// ===========================
// Language switch (EN / BG)
// ===========================
(function initLang() {
    const sw = document.getElementById('langSwitch');
    if (!sw) return;
    const apply = (lang) => {
        document.querySelectorAll('[data-' + lang + ']').forEach(el => {
            const val = el.getAttribute('data-' + lang);
            if (val != null) el.textContent = val;
        });
        sw.querySelectorAll('.lang-opt').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
        document.documentElement.lang = lang;
        try { localStorage.setItem('lang', lang); } catch (e) {}
    };
    sw.querySelectorAll('.lang-opt').forEach(b => {
        b.addEventListener('click', () => apply(b.dataset.lang));
    });
    let saved = 'en';
    try { saved = localStorage.getItem('lang') || 'en'; } catch (e) {}
    if (saved === 'bg') apply('bg');
})();

// ===========================
// Nav elements: hovering WORK / STUDIO / CONTACT / LOCATIONS lights up the
// grid squares behind them (the text turns dark via CSS).
// ===========================
(function initNavTileHighlight() {
    const sels = ['#n-work', '#n-ab', '.nav-contact-btn', '.hero-meta-location', '#langSwitch'];
    sels.forEach(sel => {
        const el = document.querySelector(sel);
        if (!el) return;
        el.addEventListener('mouseenter', () => { if (window.heroHighlight) window.heroHighlight(el, true); });
        el.addEventListener('mouseleave', () => { if (window.heroHighlight) window.heroHighlight(el, false); });
    });
})();

// ===========================
// Service media — each service scrolls through its own set of Work projects
// (distributed by theme). Hover expands to a clean 6-tile block, shows the
// project info panel, lets you scroll the projects and click through to the site.
// ===========================
(function initServiceMedia() {
    const medias = document.querySelectorAll('.svc-media');
    if (!medias.length) return;
    const svcInfo = document.getElementById('svcInfo');
    const svcNames = document.querySelectorAll('.hero-service');

    const U = id => 'https://images.unsplash.com/photo-' + id + '?w=1200&h=800&fit=crop&q=80';
    const V = f => encodeURI('public/Motion desing/' + f);

    // Work projects split across the services by theme (Motion keeps the real videos)
    const SERVICES = [
        [ // Branding
            { t: 'NIKE',   s: 'Air Max Campaign', ty: 'Brand',      y: '2024', img: U('1542291026-7eec264c27ff') },
            { t: 'GOOGLE', s: 'Pixel Campaign',   ty: 'Commercial', y: '2025', img: U('1573804633927-bfcbcd909acd') },
            { t: 'AMAZON', s: 'Prime Day',        ty: 'Campaign',   y: '2025', img: U('1523474253046-8cd2748b5fd2') }
        ],
        [ // Motion Design
            { t: 'CAMERA',      s: 'A. Dzhurov',        ty: 'Motion',         y: '2020', vid: V('Camera_z_A.Dzhurov.mp4') },
            { t: 'PINEAPPLE',   s: 'A. Dzhurov',        ty: 'Motion',         y: '2020', vid: V('Pineapple_A.Dzhurov.mp4') },
            { t: 'INFOGRAPHIC', s: 'A. Dzhurov',        ty: 'Motion',         y: '2020', vid: V('infografic_A.Dzhurov.mp4') },
            { t: 'APPLE',       s: 'Product Launch',    ty: 'Motion',         y: '2025', img: U('1591337676887-a217a6970a8a') },
            { t: 'ADIDAS',      s: 'Sport Performance', ty: 'Film',           y: '2024', img: U('1556906781-9a412961c28c') },
            { t: 'TESLA',       s: 'Model X',           ty: '3D Viz',         y: '2025', img: U('1617788138017-80ad40651399') },
            { t: 'NETFLIX',     s: 'Stranger Things',   ty: 'Title Sequence', y: '2024', img: U('1574375927938-d5a98e8ffe85') }
        ],
        [ // Digital Experiences
            { t: 'INVOICESCAN', s: 'invoicescan.eu', ty: 'Website',     y: '2024', site: true, url: 'https://invoicescan.eu/' },
            { t: 'SPOTIFY',     s: 'Year in Music',  ty: 'Interactive', y: '2024', img: U('1611162617474-5b21e879e113') },
            { t: 'META',        s: 'Quest 3',        ty: 'Experience',  y: '2025', img: U('1622519407650-3df9883f76a5') }
        ],
        [ // Product Design
            { t: 'SAMSUNG', s: 'Galaxy Unfold', ty: 'Product', y: '2024', img: U('1610945415295-d9bbf067e59c') },
            { t: 'DISNEY+', s: 'Loki Season 2', ty: 'UI/UX',   y: '2024', img: U('1626814026160-2237a95fc5a0') }
        ]
    ];

    // Work-carousel project indices for each service category
    const SERVICE_CATEGORIES = [
        [1, 7, 11],    // Branding -> NIKE, GOOGLE, AMAZON
        [3, 4, 5, 6],  // Motion Design -> APPLE, ADIDAS, TESLA, NETFLIX
        [0, 2, 9],     // Digital Experiences -> INVOICESCAN, SPOTIFY, META
        [8, 10]        // Product Design -> SAMSUNG, DISNEY+
    ];

    // scale a live-site iframe (rendered at 1280x800) to fill its current tile
    window.scaleSvcFrame = function (media) {
        const frame = media.querySelector('iframe');
        if (!frame || frame.style.display === 'none') return;
        const mw = parseFloat(media.style.width) || 0;
        const mh = parseFloat(media.style.height) || 0;
        if (!mw || !mh) return;
        frame.style.transform = 'scale(' + Math.max(mw / 1280, mh / 800) + ')';
    };

    // shared info panel bridge: which media currently owns the panel
    let activeMedia = null, activeClose = null;
    const intoEl = (e, el) => el && e.relatedTarget && (e.relatedTarget === el || el.contains(e.relatedTarget));
    if (svcInfo) {
        svcInfo.addEventListener('mouseleave', (e) => {
            if (intoEl(e, activeMedia)) return;   // moving back onto the media
            if (activeClose) activeClose();
        });
    }

    medias.forEach((media, i) => {
        const projects = SERVICES[i % SERVICES.length];
        const iframe = media.querySelector('iframe');
        const fImg = media.querySelector('.svc-frame-img');
        const fVid = media.querySelector('.svc-frame-vid');
        let proj = 0;

        if (iframe && (location.protocol === 'http:' || location.protocol === 'https:')) {
            iframe.src = iframe.dataset.src; // live site only loads over http(s)
        }

        const showProject = (idx) => {
            const n = projects.length;
            proj = ((idx % n) + n) % n;
            const p = projects[proj];
            if (iframe) iframe.style.display = p.site ? 'block' : 'none';
            if (fImg) fImg.style.display = p.img ? 'block' : 'none';
            if (fVid) fVid.style.display = p.vid ? 'block' : 'none';
            if (p.img && fImg && fImg.getAttribute('src') !== p.img) fImg.src = p.img;
            if (p.vid && fVid) {
                if (fVid.getAttribute('src') !== p.vid) { fVid.src = p.vid; try { fVid.load(); } catch (e) {} }
                try { fVid.play().catch(() => {}); } catch (e) {}
            }
            if (p.site && window.scaleSvcFrame) window.scaleSvcFrame(media);
            // only update the shared info panel for the currently hovered service
            if (svcInfo && activeMedia === media) {
                const set = (sel, val) => { const el = svcInfo.querySelector(sel); if (el) el.textContent = val; };
                set('.svc-info-num', String(proj + 1).padStart(2, '0') + ' / ' + n);
                set('.svc-info-title', p.t);
                set('.svc-info-subtitle', p.s);
                set('.svc-info-type', p.ty);
                set('.svc-info-year', p.y);
                // shrink the base font until the title actually fits its column (no overlap)
                const iw = parseFloat(media.dataset.iw) || 360;
                const titleEl = svcInfo.querySelector('.svc-info-title');
                const mainEl = svcInfo.querySelector('.svc-info-main');
                let base = iw * 0.05;
                svcInfo.style.fontSize = base + 'px';
                let guard = 0;
                while (titleEl && mainEl && titleEl.scrollWidth > mainEl.clientWidth + 1 && base > 6 && guard++ < 40) {
                    base *= 0.92;
                    svcInfo.style.fontSize = base + 'px';
                }
            }
        };
        showProject(0);

        // auto-cycle through this service's projects every 10s (staggered, paused on hover)
        if (projects.length > 1) {
            setTimeout(() => {
                setInterval(() => {
                    if (media.classList.contains('svc-media-expanded')) return;
                    showProject(proj + 1);
                }, 10000);
            }, i * 2500);
        }

        // --- hover ---
        const openMedia = () => {
            if (!media.dataset.ew) return;
            activeMedia = media; activeClose = closeMedia;
            media.style.left = media.dataset.ex + 'px';
            media.style.top = media.dataset.ey + 'px';
            media.style.width = media.dataset.ew + 'px';
            media.style.height = media.dataset.eh + 'px';
            media.classList.add('svc-media-expanded');
            document.body.classList.add('svc-focus');
            if (svcInfo && media.dataset.iw) {
                svcInfo.style.left = media.dataset.ix + 'px';
                svcInfo.style.top = media.dataset.iy + 'px';
                svcInfo.style.width = media.dataset.iw + 'px';
                svcInfo.style.height = media.dataset.ih + 'px';
                svcInfo.classList.add('svc-info-shown');
                if (svcNames[i]) svcNames[i].style.opacity = '0';
            }
            showProject(proj); // after the panel has its size, so the text fit is correct
        };
        const closeMedia = () => {
            if (!media.dataset.bw) return;
            if (activeMedia === media) { activeMedia = null; activeClose = null; }
            media.style.left = media.dataset.bx + 'px';
            media.style.top = media.dataset.by + 'px';
            media.style.width = media.dataset.bw + 'px';
            media.style.height = media.dataset.bh + 'px';
            media.classList.remove('svc-media-expanded');
            document.body.classList.remove('svc-focus');
            if (window.scaleSvcFrame) window.scaleSvcFrame(media);
            if (svcInfo) {
                svcInfo.classList.remove('svc-info-shown');
                if (svcNames[i]) svcNames[i].style.opacity = '';
            }
            showProject(0); // back to the first project
        };

        media.addEventListener('mouseenter', openMedia);
        media.addEventListener('mouseleave', (e) => {
            if (intoEl(e, svcInfo)) return; // moving onto the info panel keeps it open
            closeMedia();
        });

        // click opens the current project's site (if it has a url)
        media.addEventListener('click', () => {
            const p = projects[proj];
            if (p && p.url) window.open(p.url, '_blank', 'noopener');
        });

        // the service NAME acts as a button -> opens the Work section at this category
        const nameEl = svcNames[i];
        if (nameEl) {
            nameEl.style.cursor = 'pointer';
            nameEl.addEventListener('click', () => {
                if (window.openWorkCategory) window.openWorkCategory(SERVICE_CATEGORIES[i % SERVICE_CATEGORIES.length]);
            });
            // same hover effect as the nav buttons: light up the grid square behind it
            nameEl.addEventListener('mouseenter', () => { if (window.heroHighlight) window.heroHighlight(nameEl, true); });
            nameEl.addEventListener('mouseleave', () => { if (window.heroHighlight) window.heroHighlight(nameEl, false); });
        }

        // scroll through this service's projects while hovered (one per gesture)
        let wheelLock = false;
        media.addEventListener('wheel', (e) => {
            if (!media.classList.contains('svc-media-expanded')) return;
            e.preventDefault();
            if (wheelLock) return;
            wheelLock = true;
            setTimeout(() => { wheelLock = false; }, 350);
            showProject(proj + (e.deltaY > 0 ? 1 : -1));
        }, { passive: false });
    });
})();

// ===========================
// Dynamic Logo Sizing
// ===========================
function resizeLogo() {
    const navLeft = document.querySelector('.nav-left');
    const contactBtn = document.querySelector('.nav-contact-btn');
    const logoLines = document.querySelectorAll('.logo-line');
    if (!navLeft || !contactBtn || !logoLines.length) return;

    const navHeight = navLeft.offsetHeight;
    const contactHeight = contactBtn.offsetHeight;
    const paddingTop = 30;
    const gap = 40; // gap between logo lines + extra breathing room
    const availableHeight = navHeight - paddingTop - contactHeight - gap;
    // FRAGMENT=8 + FABRIC=6 = 14 characters total, each ~1.15em tall in upright mode
    const fontSize = Math.floor(availableHeight / (14 * 1.15));
    const clamped = Math.max(14, Math.min(fontSize, 50));
    logoLines.forEach(line => {
        line.style.fontSize = clamped + 'px';
    });
}

window.addEventListener('load', resizeLogo);
window.addEventListener('resize', resizeLogo);

// ===========================
// Advanced Cursor Effect
// ===========================
const cursor = document.querySelector('.cursor');
const cursorFollower = document.querySelector('.cursor-follower');

let mouseX = 0;
let mouseY = 0;
let cursorX = 0;
let cursorY = 0;
let followerX = 0;
let followerY = 0;

document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
});

function animateCursor() {
    // Smooth cursor movement
    const speed = 0.2;
    const followerSpeed = 0.1;
    
    cursorX += (mouseX - cursorX) * speed;
    cursorY += (mouseY - cursorY) * speed;
    
    followerX += (mouseX - followerX) * followerSpeed;
    followerY += (mouseY - followerY) * followerSpeed;
    
    if (cursor && cursorFollower) {
        cursor.style.left = cursorX + 'px';
        cursor.style.top = cursorY + 'px';

        cursorFollower.style.left = followerX + 'px';
        cursorFollower.style.top = followerY + 'px';

        // tint the cursor with a palette colour from the tile under it
        // (skip while an overlay is open so its own cursor style applies)
        const inOverlay = document.querySelector('.pa.active, #contactOverlay.active');
        if (inOverlay) {
            cursor.style.backgroundColor = '';
            cursorFollower.style.borderColor = '';
        } else if (window.heroCursorColorAt) {
            const col = window.heroCursorColorAt(mouseX, mouseY);
            if (col) {
                cursor.style.backgroundColor = col;
                cursorFollower.style.borderColor = col;
            }
        }
    }

    requestAnimationFrame(animateCursor);
}

if (window.innerWidth > 768) {
    animateCursor();
}

// Cursor hover effects
const hoverElements = document.querySelectorAll('a, button, .work-item, .nav-link, .logo-svg, .n-l, .nav-side-btn, .nav-contact-btn, .pa-close');
hoverElements.forEach(el => {
    el.addEventListener('mouseenter', () => {
        if (cursorFollower) {
            cursorFollower.classList.add('hover');
        }
        if (cursor) {
            cursor.style.transform = 'translate(-50%, -50%) scale(1.5)';
        }
    });

    el.addEventListener('mouseleave', () => {
        if (cursorFollower) {
            cursorFollower.classList.remove('hover');
        }
        if (cursor) {
            cursor.style.transform = 'translate(-50%, -50%) scale(1)';
        }
    });
});

// ===========================
// Enhanced Navigation Circle Animation
// ===========================
const navLinks = document.querySelectorAll('.nav-link');

// Animate circles on page load with stagger effect
setTimeout(() => {
    navLinks.forEach((link, index) => {
        setTimeout(() => {
            const circle = link.querySelector('.n-c_');
            const circleInner = link.querySelector('.n-c');
            const circleStroke = link.querySelector('.n-c-s');
            const textContainer = link.querySelector('.y');
            
            if (circle && circleInner && circleStroke) {
                circle.style.opacity = '0.3';
                circleInner.style.opacity = '0.3';
                circleStroke.style.opacity = '0.3';
                circleInner.style.transform = 'rotate(-45deg)';
            }
            
            if (textContainer) {
                textContainer.style.transform = 'translate3d(0%, 0%, 0px)';
            }
        }, index * 80);
    });
}, 800);

// Add mouseenter/mouseleave effects for smooth interactions
navLinks.forEach(link => {
    link.addEventListener('mouseenter', () => {
        const text = link.querySelector('.y');
        if (text) {
            text.style.transform = 'translate3d(3px, 0%, 0px)';
        }
    });
    
    link.addEventListener('mouseleave', () => {
        const text = link.querySelector('.y');
        if (text && !link.classList.contains('active')) {
            text.style.transform = 'translate3d(0%, 0%, 0px)';
        }
    });
});

// ===========================
// Logo Animation on Scroll
// ===========================
const logo = document.getElementById('logo');
let lastLogoScroll = 0;

window.addEventListener('scroll', () => {
    const currentScroll = window.pageYOffset;
    
    if (logo) {
        // Subtle scale effect based on scroll
        const scale = Math.max(0.9, 1 - (currentScroll * 0.0001));
        const opacity = Math.max(0.8, 1 - (currentScroll * 0.0005));
        
        logo.style.transform = `scale(${scale})`;
        logo.style.opacity = opacity;
        
        // Reset on scroll to top
        if (currentScroll < 10) {
            logo.style.transform = 'scale(1)';
            logo.style.opacity = '1';
        }
    }
    
    lastLogoScroll = currentScroll;
}, { passive: true });

// ===========================
// Navigation
// ===========================
const nav = document.querySelector('.nav');
const navToggle = document.getElementById('navToggle');
const navMenu = document.querySelector('.nav-menu');
// navLinks already declared above for circle animations

// Scrolled navigation
window.addEventListener('scroll', () => {
    if (window.scrollY > 100) {
        nav.classList.add('scrolled');
    } else {
        nav.classList.remove('scrolled');
    }
});

// Mobile menu toggle
navToggle.addEventListener('click', () => {
    navToggle.classList.toggle('active');
    navMenu.classList.toggle('active');
    document.body.style.overflow = navMenu.classList.contains('active') ? 'hidden' : '';
    
    // Stagger animation for mobile menu items
    if (navMenu.classList.contains('active')) {
        navLinks.forEach((link, index) => {
            setTimeout(() => {
                link.style.opacity = '1';
                link.style.transform = 'translateX(0)';
            }, index * 50);
        });
    } else {
        navLinks.forEach((link) => {
            link.style.opacity = '';
            link.style.transform = '';
        });
    }
});

// Close mobile menu on link click
navLinks.forEach(link => {
    link.addEventListener('click', () => {
        navToggle.classList.remove('active');
        navMenu.classList.remove('active');
        document.body.style.overflow = '';
    });
});

// ===========================
// Smooth Scroll
// ===========================
navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = link.getAttribute('href');
        const targetSection = document.querySelector(targetId);
        
        if (targetSection) {
            const offsetTop = targetSection.offsetTop - 80;
            window.scrollTo({
                top: offsetTop,
                behavior: 'smooth'
            });
        }
    });
});

// Handle logo click - scroll to top
const logoLink = document.querySelector('.nav-logo');
if (logoLink) {
    logoLink.addEventListener('click', (e) => {
        e.preventDefault();
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
}

// ===========================
// Magnetic Button Effect
// ===========================
const magneticButtons = document.querySelectorAll('.magnetic-btn');

magneticButtons.forEach(button => {
    button.addEventListener('mousemove', (e) => {
        const rect = button.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;
        
        const distance = Math.sqrt(x * x + y * y);
        const maxDistance = rect.width;
        
        if (distance < maxDistance) {
            const strength = (1 - distance / maxDistance) * 0.3;
            button.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
        }
    });
    
    button.addEventListener('mouseleave', () => {
        button.style.transform = 'translate(0, 0)';
    });
});

// ===========================
// Intersection Observer for Animations
// ===========================
const observerOptions = {
    threshold: 0.2,
    rootMargin: '0px 0px -100px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
        }
    });
}, observerOptions);

// Observe service items
const serviceItems = document.querySelectorAll('.service-item');
serviceItems.forEach((item, index) => {
    item.style.transitionDelay = `${index * 0.2}s`;
    observer.observe(item);
});

// Observe work items
const workItems = document.querySelectorAll('.work-item');
workItems.forEach((item, index) => {
    item.style.transitionDelay = `${index * 0.1}s`;
    observer.observe(item);
});

// ===========================
// Contact Form
// ===========================
const contactForm = document.getElementById('contactForm');

contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    // Get form data
    const formData = new FormData(contactForm);
    const name = formData.get('name');
    const email = formData.get('email');
    const message = formData.get('message');
    
    // Here you would typically send the data to a server
    console.log('Form submitted:', { name, email, message });
    
    // Show success message (you can customize this)
    alert('Thank you for your message! We will get back to you soon.');
    
    // Reset form
    contactForm.reset();
});

// ===========================
// Enhanced Parallax Effect on Hero
// ===========================
let ticking = false;
let lastScrollY = window.scrollY;
let parallaxMouseX = 0;
let parallaxMouseY = 0;

// Mouse move parallax
document.addEventListener('mousemove', (e) => {
    parallaxMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    parallaxMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
});

window.addEventListener('scroll', () => {
    lastScrollY = window.scrollY;
    
    if (!ticking) {
        window.requestAnimationFrame(() => {
            updateParallax();
            ticking = false;
        });
        ticking = true;
    }
});

function updateParallax() {
    const hero = document.querySelector('.hero');
    const heroGradient = document.querySelector('.hero-gradient');
    const heroVideo = document.querySelector('.hero-video');
    
    if (hero && lastScrollY < window.innerHeight) {
        const scrollProgress = lastScrollY / window.innerHeight;
        
        // Parallax for hero content
        hero.style.transform = `translateY(${lastScrollY * 0.5}px)`;
        hero.style.opacity = 1 - scrollProgress;
        
        // Rotate and scale gradient with mouse movement
        if (heroGradient) {
            heroGradient.style.transform = `
                translate(-50%, -50%) 
                scale(${1 + scrollProgress * 0.5}) 
                rotate(${scrollProgress * 45 + parallaxMouseX * 10}deg)
            `;
        }
        
        // Move video with mouse
        if (heroVideo) {
            heroVideo.style.transform = `
                translate(-50%, -50%)
                translate(${parallaxMouseX * 20}px, ${parallaxMouseY * 20}px)
            `;
        }
    }
    
    // Parallax for service items
    const serviceItems = document.querySelectorAll('.service-item.visible');
    serviceItems.forEach((item, index) => {
        const rect = item.getBoundingClientRect();
        const scrollProgress = (window.innerHeight - rect.top) / window.innerHeight;
        
        if (scrollProgress > 0 && scrollProgress < 1) {
            const offset = (scrollProgress - 0.5) * 50;
            item.style.transform = `translateY(${offset}px)`;
        }
    });
    
    // Parallax for contact overlay backgrounds
    const contactBg = document.querySelector('#contactOverlay .pa-bg');
    const contactBg2 = document.querySelector('#contactOverlay .pa-bg-2');
    
    if (contactBg) {
        const moveX = parallaxMouseX * 5;
        const moveY = parallaxMouseY * 5;
        contactBg.style.transform = `translate3d(${moveX}%, ${moveY}%, 0px)`;
        
        if (contactBg2) {
            const moveX2 = -parallaxMouseX * 3;
            const moveY2 = -parallaxMouseY * 3;
            contactBg2.style.transform = `translate3d(${moveX2}%, ${moveY2}%, 0px)`;
        }
    }
}

// ===========================
// Work Item Hover Effects
// ===========================
workItems.forEach(item => {
    const overlay = item.querySelector('.work-overlay');
    
    item.addEventListener('mousemove', (e) => {
        const rect = item.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width - 0.5) * 20;
        const y = ((e.clientY - rect.top) / rect.height - 0.5) * 20;
        
        const image = item.querySelector('.work-image');
        if (image) {
            image.style.transform = `scale(1.15) translate(${x}px, ${y}px)`;
        }
    });
    
    item.addEventListener('mouseleave', () => {
        const image = item.querySelector('.work-image');
        if (image) {
            image.style.transform = 'scale(1) translate(0, 0)';
        }
    });
});

// ===========================
// Active Section Highlight in Nav
// ===========================
const sections = document.querySelectorAll('section[id]');

window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;
    
    sections.forEach(section => {
        const sectionHeight = section.offsetHeight;
        const sectionTop = section.offsetTop - 100;
        const sectionId = section.getAttribute('id');
        
        if (scrollY > sectionTop && scrollY <= sectionTop + sectionHeight) {
            navLinks.forEach(link => {
                link.classList.remove('active');
                if (link.getAttribute('href') === `#${sectionId}`) {
                    link.classList.add('active');
                }
            });
        }
    });
});

// ===========================
// Preloader & Page Load Animation
// ===========================
window.addEventListener('load', () => {
    setTimeout(() => {
        document.body.style.transition = 'opacity 0.5s ease';
        document.body.style.opacity = '1';
    }, 100);
    
    // Ensure hero video plays
    const heroVideo = document.querySelector('.hero-video');
    if (heroVideo) {
        heroVideo.play().catch(err => {
            console.log('Video autoplay failed:', err);
            // Try again after user interaction
            document.addEventListener('click', () => {
                heroVideo.play();
            }, { once: true });
        });
    }
});

// ===========================
// Stats Counter Animation
// ===========================
function animateCounter(element, target, duration = 2000) {
    let start = 0;
    const increment = target / (duration / 16);
    
    const counter = setInterval(() => {
        start += increment;
        if (start >= target) {
            element.textContent = target + (element.textContent.includes('+') ? '+' : '');
            clearInterval(counter);
        } else {
            element.textContent = Math.floor(start) + (element.textContent.includes('+') ? '+' : '');
        }
    }, 16);
}

const statsObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const statNumbers = entry.target.querySelectorAll('.stat-number');
            statNumbers.forEach(stat => {
                const text = stat.textContent;
                const hasPlus = text.includes('+');
                const number = parseInt(text.replace('+', ''));
                
                animateCounter(stat, number, 2000);
                if (hasPlus) {
                    setTimeout(() => {
                        stat.textContent = number + '+';
                    }, 2000);
                }
            });
            statsObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.5 });

const aboutStats = document.querySelector('.about-stats');
if (aboutStats) {
    statsObserver.observe(aboutStats);
}

// ===========================
// Smooth Scroll Enhancement with Momentum
// ===========================
let scrollVelocity = 0;
let smoothScrollTarget = 0;

function smoothScrollUpdate() {
    smoothScrollTarget += scrollVelocity;
    scrollVelocity *= 0.95; // Damping
    
    if (Math.abs(scrollVelocity) > 0.5) {
        requestAnimationFrame(smoothScrollUpdate);
    }
}

// ===========================
// Enhanced Form Interactions
// ===========================
const formInputs = document.querySelectorAll('.form-group input, .form-group textarea');

formInputs.forEach(input => {
    input.addEventListener('focus', () => {
        input.parentElement.style.transform = 'translateY(-2px)';
    });
    
    input.addEventListener('blur', () => {
        input.parentElement.style.transform = 'translateY(0)';
    });
});

// ===========================
// Service Item Stagger Animation
// ===========================
const serviceObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry, index) => {
        if (entry.isIntersecting) {
            setTimeout(() => {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }, index * 150);
        }
    });
}, { threshold: 0.3 });

serviceItems.forEach(item => {
    serviceObserver.observe(item);
});

// ===========================
// Navigation Link Active State with Smooth Transition
// ===========================
window.addEventListener('scroll', () => {
    const scrollPosition = window.scrollY + 120;
    
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        const sectionHeight = section.offsetHeight;
        const sectionId = section.getAttribute('id');
        
        if (scrollPosition >= sectionTop && scrollPosition < sectionTop + sectionHeight) {
            navLinks.forEach(link => {
                link.style.opacity = '0.6';
                link.classList.remove('active');
                
                // Reset circle indicators
                const circleContainer = link.querySelector('.n-c_');
                const circle = link.querySelector('.n-c');
                const circleStroke = link.querySelector('.n-c-s');
                
                if (circleContainer && circle && circleStroke) {
                    circleContainer.style.opacity = '0.3';
                    circle.style.opacity = '0.3';
                    circleStroke.style.opacity = '0.3';
                    circleStroke.style.strokeDashoffset = '37.6991';
                }
                
                if (link.getAttribute('href') === `#${sectionId}`) {
                    link.style.opacity = '1';
                    link.classList.add('active');
                    
                    // Animate active link circle
                    if (circleContainer && circle && circleStroke) {
                        circleContainer.style.opacity = '1';
                        circle.style.opacity = '1';
                        circle.style.transform = 'rotate(0deg)';
                        circleStroke.style.opacity = '1';
                        circleStroke.style.strokeDashoffset = '0';
                    }
                }
            });
        }
    });
});

// ===========================
// Image Lazy Loading Effect
// ===========================
const imageObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.filter = 'blur(0)';
            imageObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.1 });

document.querySelectorAll('.work-image').forEach(img => {
    img.style.opacity = '0';
    img.style.filter = 'blur(10px)';
    img.style.transition = 'opacity 0.6s ease, filter 0.6s ease';
    imageObserver.observe(img);
});

// ===========================
// Scroll Direction Detection
// ===========================
let lastScroll = 0;

window.addEventListener('scroll', () => {
    const currentScroll = window.pageYOffset;
    
    if (currentScroll > lastScroll && currentScroll > 100) {
        // Scrolling down
        nav.style.transform = 'translateY(-100%)';
    } else {
        // Scrolling up
        nav.style.transform = 'translateY(0)';
    }
    
    lastScroll = currentScroll;
});

// ===========================
// Studio Page Overlay Handler
// ===========================
const studioBtn = document.getElementById('n-ab');
const studioOverlay = document.getElementById('studioOverlay');
const studioClose = document.getElementById('studioClose');

// Keep close button visible while scrolling in overlays
function setupOverlayCloseButton(overlay, closeButton) {
    if (!overlay || !closeButton) return;

    overlay.addEventListener('scroll', () => {
        const scrollTop = overlay.scrollTop;
        closeButton.style.transform = `translateY(${scrollTop}px) rotate(0deg)`;
    });

    // Reset transform on hover for rotation effect
    closeButton.addEventListener('mouseenter', () => {
        const scrollTop = overlay.scrollTop;
        closeButton.style.transform = `translateY(${scrollTop}px) rotate(90deg)`;
    });

    closeButton.addEventListener('mouseleave', () => {
        const scrollTop = overlay.scrollTop;
        closeButton.style.transform = `translateY(${scrollTop}px) rotate(0deg)`;
    });
}

// Setup for studio overlay
if (studioOverlay && studioClose) {
    setupOverlayCloseButton(studioOverlay, studioClose);
}

if (studioBtn && studioOverlay) {
    // Open Studio overlay
    studioBtn.addEventListener('click', (e) => {
        e.preventDefault();
        studioOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
        
        // Trigger animations with stagger effect
        setTimeout(() => {
            const allY = studioOverlay.querySelectorAll('.y');
            allY.forEach((el, index) => {
                setTimeout(() => {
                    el.style.transform = 'translate3d(0%, 0%, 0px)';
                }, index * 50);
            });
            
            const allZY = studioOverlay.querySelectorAll('.z-y');
            allZY.forEach((el, index) => {
                setTimeout(() => {
                    el.style.opacity = '1';
                    el.style.transform = 'translateY(0)';
                }, index * 100 + 200);
            });
            
            const allLines = studioOverlay.querySelectorAll('.pa-li div');
            allLines.forEach((el, index) => {
                setTimeout(() => {
                    el.style.transform = 'translate3d(0%, 0%, 0px)';
                }, index * 150 + 300);
            });
        }, 100);
    });
    
    // Close Studio overlay
    if (studioClose) {
        studioClose.addEventListener('click', () => {
            studioOverlay.classList.remove('active');
            document.body.style.overflow = '';
            
            // Reset animations
            setTimeout(() => {
                const allY = studioOverlay.querySelectorAll('.y');
                allY.forEach(el => {
                    el.style.transform = 'translate3d(0%, 102%, 0px)';
                });
                
                const allZY = studioOverlay.querySelectorAll('.z-y');
                allZY.forEach(el => {
                    el.style.opacity = '0';
                    el.style.transform = 'translateY(30px)';
                });
                
                const allLines = studioOverlay.querySelectorAll('.pa-li div');
                allLines.forEach(el => {
                    el.style.transform = 'translate3d(-102%, 0%, 0px)';
                });
            }, 800);
        });
    }
    
    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && studioOverlay.classList.contains('active')) {
            studioClose.click();
        }
    });
}

// ===========================
// Work Carousel Handler
// ===========================
const workBtn = document.getElementById('n-work');
const workOverlay = document.getElementById('workOverlay');
const workClose = document.getElementById('workClose');

// Setup for work overlay close button
if (workOverlay && workClose) {
    setupOverlayCloseButton(workOverlay, workClose);
}

// Project data with background colors - matching 28k.studio style
const projects = [
    { title: 'INVOICESCAN', subtitle: 'invoicescan.eu', type: 'Website', year: '2024', bgColor: '#3A5458', url: 'https://invoicescan.eu/' },
    { title: 'NIKE', subtitle: 'Air Max Campaign', type: 'Brand', year: '2024', bgColor: '#1F1F1F' },
    { title: 'SPOTIFY', subtitle: 'Year in Music', type: 'Interactive', year: '2024', bgColor: '#C9ADA7' },
    { title: 'APPLE', subtitle: 'Product Launch', type: 'Motion', year: '2025', bgColor: '#FDFDF9' },
    { title: 'ADIDAS', subtitle: 'Sport Performance', type: 'Film', year: '2024', bgColor: '#3A5458' },
    { title: 'TESLA', subtitle: 'Model X', type: '3D Viz', year: '2025', bgColor: '#1F1F1F' },
    { title: 'NETFLIX', subtitle: 'Stranger Things', type: 'Title Sequence', year: '2024', bgColor: '#C9ADA7' },
    { title: 'GOOGLE', subtitle: 'Pixel Campaign', type: 'Commercial', year: '2025', bgColor: '#FDFDF9' },
    { title: 'SAMSUNG', subtitle: 'Galaxy Unfold', type: 'Product', year: '2024', bgColor: '#3A5458' },
    { title: 'META', subtitle: 'Quest 3', type: 'Experience', year: '2025', bgColor: '#1F1F1F' },
    { title: 'DISNEY+', subtitle: 'Loki Season 2', type: 'UI/UX', year: '2024', bgColor: '#C9ADA7' },
    { title: 'AMAZON', subtitle: 'Prime Day', type: 'Campaign', year: '2025', bgColor: '#FDFDF9' }
];

let currentIndex = 0;
let isScrolling = false;
let scrollMomentum = 0;
let targetIndex = 0;
// Work carousel playlist: which project indices are shown (all, or one category)
let playlist = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
function navProject(dir) {
    const len = playlist.length;
    let pos = playlist.indexOf(currentIndex);
    if (pos < 0) pos = 0;
    currentIndex = playlist[(pos + dir + len) % len];
}

if (workBtn && workOverlay) {
    const slides = workOverlay.querySelectorAll('.work-slide');
    const projectTitle = workOverlay.querySelector('.work-project-title');
    const projectSubtitle = workOverlay.querySelector('.work-project-subtitle');
    const projectType = workOverlay.querySelector('.work-project-type-label');
    const projectYear = workOverlay.querySelector('.work-project-year');
    const counterCurrent = workOverlay.querySelector('.work-counter-current');
    const hudElements = workOverlay.querySelectorAll('.work-date-label, .work-date-copy, .work-date, .work-day');
    const closeButtonLines = workOverlay.querySelectorAll('.pa-close svg line');
    const transitionContainer = document.getElementById('workTransitionContainer');

    // Live site embeds: only load the iframe when the page is served over
    // http(s). On file:// the embedded app can't render correctly, so we keep
    // the poster screenshot instead of showing a broken/grey frame.
    workOverlay.querySelectorAll('.work-slide-frame[data-src]').forEach((frame) => {
        if (location.protocol === 'http:' || location.protocol === 'https:') {
            frame.addEventListener('load', () => frame.classList.add('loaded'));
            frame.src = frame.dataset.src;
        }
    });

    // Function to create dynamic transition elements on scroll
    function createTransitionElements() {
        if (!transitionContainer) return;
        
        // Create 8-12 random elements
        const elementCount = Math.floor(Math.random() * 5) + 8;
        
        for (let i = 0; i < elementCount; i++) {
            const element = document.createElement('div');
            element.className = 'transition-element';
            
            // Random type: circle, ring, or dot
            const types = ['transition-circle', 'transition-ring', 'transition-dot'];
            const randomType = types[Math.floor(Math.random() * types.length)];
            element.classList.add(randomType);
            
            // Random position
            const x = Math.random() * 100;
            const y = Math.random() * 100;
            element.style.left = x + '%';
            element.style.top = y + '%';
            
            // Random size
            const size = Math.floor(Math.random() * 150) + 50;
            element.style.width = size + 'px';
            element.style.height = size + 'px';
            
            // Random delay
            element.style.animationDelay = (Math.random() * 0.3) + 's';
            
            // Random animation
            const animations = ['transitionBurst', 'transitionExpand', 'transitionFade'];
            const randomAnim = animations[Math.floor(Math.random() * animations.length)];
            element.style.animationName = randomAnim;
            
            transitionContainer.appendChild(element);
            
            // Remove after animation completes
            setTimeout(() => {
                if (element.parentNode) {
                    element.remove();
                }
            }, 1500);
        }
        
        // Create sliding rectangles from different directions
        const rectCount = Math.floor(Math.random() * 3) + 4; // 4-6 rectangles
        
        for (let i = 0; i < rectCount; i++) {
            const rect = document.createElement('div');
            rect.className = 'transition-rect';
            
            // Random colors - vibrant and varied
            const colors = [
                'linear-gradient(135deg, rgba(120, 100, 180, 0.5), rgba(80, 120, 160, 0.4))',
                'linear-gradient(135deg, rgba(100, 150, 200, 0.5), rgba(70, 100, 150, 0.4))',
                'linear-gradient(135deg, rgba(140, 110, 190, 0.5), rgba(90, 130, 170, 0.4))',
                'linear-gradient(135deg, rgba(90, 120, 180, 0.5), rgba(110, 90, 160, 0.4))',
                'linear-gradient(135deg, rgba(130, 120, 200, 0.5), rgba(80, 110, 170, 0.4))',
                'linear-gradient(135deg, rgba(100, 130, 190, 0.5), rgba(120, 100, 180, 0.4))'
            ];
            const randomColor = colors[Math.floor(Math.random() * colors.length)];
            rect.style.background = randomColor;
            
            // Randomly choose horizontal or vertical movement
            const moveVertical = Math.random() > 0.6; // 40% chance of vertical
            
            if (moveVertical) {
                // Top to bottom movement
                const width = Math.floor(Math.random() * 250) + 200; // 200-450px wide
                const height = Math.floor(Math.random() * 150) + 100; // 100-250px tall
                rect.style.width = width + 'px';
                rect.style.height = height + 'px';
                
                // Random horizontal position
                const xPos = Math.random() * 80; // 0-80% from left
                rect.style.left = xPos + '%';
                rect.style.top = '-' + (height + 100) + 'px';
                rect.style.animationName = 'slideTopToBottom';
                
                const duration = (Math.random() * 0.4) + 0.8; // 0.8-1.2s
                rect.style.animationDuration = duration + 's';
            } else {
                // Horizontal movement (left-right or right-left)
                const width = Math.floor(Math.random() * 400) + 300; // 300-700px wide
                const height = Math.floor(Math.random() * 200) + 150; // 150-350px tall
                rect.style.width = width + 'px';
                rect.style.height = height + 'px';
                
                // Random vertical position
                const yPos = Math.random() * 70; // 0-70% from top
                rect.style.top = yPos + '%';
                
                // Random direction: left-to-right or right-to-left
                const direction = Math.random() > 0.5 ? 'ltr' : 'rtl';
                
                if (direction === 'ltr') {
                    rect.style.left = '-' + (width + 100) + 'px';
                    rect.style.animationName = 'slideLeftToRight';
                } else {
                    rect.style.right = '-' + (width + 100) + 'px';
                    rect.style.animationName = 'slideRightToLeft';
                }
                
                const duration = (Math.random() * 0.4) + 0.9; // 0.9-1.3s
                rect.style.animationDuration = duration + 's';
            }
            
            // Random animation delay
            rect.style.animationDelay = (Math.random() * 0.3) + 's';
            rect.style.animationTimingFunction = 'cubic-bezier(0.19, 1, 0.22, 1)';
            rect.style.animationFillMode = 'forwards';
            
            transitionContainer.appendChild(rect);
            
            // Remove after animation
            setTimeout(() => {
                if (rect.parentNode) {
                    rect.remove();
                }
            }, 2000);
        }
    }

    // Function to determine if a color is dark
    function isColorDark(color) {
        // Extract all RGB values from gradient
        const matches = color.match(/#([0-9a-fA-F]{6})/g);
        if (!matches || matches.length === 0) return false;
        
        // Check both colors in gradient and use the darker one
        let darkestLuminance = 1;
        
        matches.forEach(hexColor => {
            const hex = hexColor.replace('#', '');
            const r = parseInt(hex.substr(0, 2), 16);
            const g = parseInt(hex.substr(2, 2), 16);
            const b = parseInt(hex.substr(4, 2), 16);
            
            // Calculate relative luminance (perceived brightness)
            const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            
            if (luminance < darkestLuminance) {
                darkestLuminance = luminance;
            }
        });
        
        // If darkest luminance is less than 0.55, consider it dark
        return darkestLuminance < 0.55;
    }

    function updateCarousel(animate = true) {
        // Transition elements removed - no animations
        
        slides.forEach((slide, index) => {
            slide.removeAttribute('data-position');
            const slideImage = slide.querySelector('.work-slide-image');
            
            // Calculate relative position to current index
            const relativePos = index - currentIndex;
            
            if (index === currentIndex) {
                slide.setAttribute('data-position', 'center');
                // Don't overlay the title text on real site screenshots (projects with a url)
                if (projects[currentIndex].url) {
                    slideImage.removeAttribute('data-title');
                    slide.style.cursor = 'pointer';
                } else {
                    slideImage.setAttribute('data-title', projects[currentIndex].title);
                    slide.style.cursor = '';
                }
            } else {
                slideImage.removeAttribute('data-title');
                slide.style.cursor = '';
                // left/right neighbours come from the playlist (so a category shows only its own)
                const pos = playlist.indexOf(currentIndex);
                const leftIdx = playlist[(pos - 1 + playlist.length) % playlist.length];
                const rightIdx = playlist[(pos + 1) % playlist.length];
                if (playlist.length > 1 && index === leftIdx) {
                    slide.setAttribute('data-position', 'left');
                } else if (playlist.length > 1 && index === rightIdx) {
                    slide.setAttribute('data-position', 'right');
                }
            }
        });

        // Update project info with stagger animation
        const project = projects[currentIndex];
        
        // Animate text out then in
        if (animate) {
            projectTitle.style.transform = 'translateX(-20px)';
            projectTitle.style.opacity = '0';
            projectSubtitle.style.transform = 'translateX(-20px)';
            projectSubtitle.style.opacity = '0';
            projectType.style.transform = 'translateX(20px)';
            projectType.style.opacity = '0';
            projectYear.style.transform = 'translateX(20px)';
            projectYear.style.opacity = '0';
            
            setTimeout(() => {
                projectTitle.textContent = project.title;
                projectSubtitle.textContent = project.subtitle;
                projectType.textContent = project.type;
                projectYear.textContent = project.year;
                
                projectTitle.style.transform = 'translateX(0)';
                projectTitle.style.opacity = '1';
                projectSubtitle.style.transform = 'translateX(0)';
                projectSubtitle.style.opacity = '1';
                projectType.style.transform = 'translateX(0)';
                projectType.style.opacity = '1';
                projectYear.style.transform = 'translateX(0)';
                projectYear.style.opacity = '1';
            }, 300);
        } else {
            projectTitle.textContent = project.title;
            projectSubtitle.textContent = project.subtitle;
            projectType.textContent = project.type;
            projectYear.textContent = project.year;
        }
        
        // Update counter — position within the playlist / playlist length
        const pos = Math.max(0, playlist.indexOf(currentIndex));
        counterCurrent.textContent = (pos + 1).toString().padStart(2, '0');
        const counterTot = workOverlay.querySelector('.work-counter-total');
        if (counterTot) counterTot.textContent = playlist.length.toString().padStart(2, '0');
        
        // Update background color on .pa-bg element with smooth transition
        const paBg = workOverlay.querySelector('.pa-bg');
        if (project.bgColor && paBg) {
            paBg.style.backgroundColor = project.bgColor;
        }
        
        // Pick readable text colors based on how dark the background is
        const isDarkBg = (hex) => {
            if (!hex) return false;
            const c = hex.replace('#', '');
            const r = parseInt(c.substring(0, 2), 16);
            const g = parseInt(c.substring(2, 4), 16);
            const b = parseInt(c.substring(4, 6), 16);
            // Perceived luminance (0 = black, 255 = white)
            return (0.299 * r + 0.587 * g + 0.114 * b) < 140;
        };
        const dark = isDarkBg(project.bgColor);
        const mainColor = dark ? '#f5f5f5' : '#333';
        const mutedColor = dark ? 'rgba(245, 245, 245, 0.6)' : 'rgba(51, 51, 51, 0.6)';

        projectTitle.style.setProperty('color', mainColor, 'important');
        projectSubtitle.style.setProperty('color', mutedColor, 'important');
        projectType.style.setProperty('color', mainColor, 'important');
        projectYear.style.setProperty('color', mutedColor, 'important');
        hudElements.forEach(el => {
            el.style.setProperty('color', mainColor, 'important');
        });
        closeButtonLines.forEach(line => {
            line.setAttribute('stroke', mainColor);
        });
        if (counterCurrent) {
            counterCurrent.style.setProperty('color', mainColor, 'important');
        }
        const counterSeparator = workOverlay.querySelector('.work-counter-separator');
        const counterTotal = workOverlay.querySelector('.work-counter-total');
        if (counterSeparator) counterSeparator.style.setProperty('color', mutedColor, 'important');
        if (counterTotal) counterTotal.style.setProperty('color', mutedColor, 'important');
    }

    // Smooth momentum-based wheel navigation
    function handleWheel(e) {
        if (!workOverlay.classList.contains('active')) return;
        e.preventDefault();
        
        if (isScrolling) return;
        
        scrollMomentum += e.deltaY;
        
        // Debounce scroll events
        clearTimeout(handleWheel.timeout);
        handleWheel.timeout = setTimeout(() => {
            if (Math.abs(scrollMomentum) > 30) {
                isScrolling = true;
                
                if (scrollMomentum > 0) {
                    // Scroll down = next project
                    navProject(1);
                } else {
                    // Scroll up = previous project
                    navProject(-1);
                }
                
                updateCarousel(true);
                scrollMomentum = 0;
                
                setTimeout(() => {
                    isScrolling = false;
                }, 1200);
            } else {
                scrollMomentum = 0;
            }
        }, 50);
    }

    // Add wheel event listener
    workOverlay.addEventListener('wheel', handleWheel, { passive: false });

    // Keyboard navigation with smooth animation
    document.addEventListener('keydown', (e) => {
        if (workOverlay.classList.contains('active')) {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (!isScrolling) {
                    isScrolling = true;
                    navProject(-1);
                    updateCarousel(true);
                    setTimeout(() => { isScrolling = false; }, 1200);
                }
            } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                if (!isScrolling) {
                    isScrolling = true;
                    navProject(1);
                    updateCarousel(true);
                    setTimeout(() => { isScrolling = false; }, 1200);
                }
            }
        }
    });

    // Open Work overlay
    // Open the project's URL when its centered slide is clicked
    slides.forEach((slide, index) => {
        slide.addEventListener('click', () => {
            if (index !== currentIndex) return;
            const url = projects[currentIndex] && projects[currentIndex].url;
            if (url) {
                window.open(url, '_blank', 'noopener');
            }
        });
    });

    const ALL_PROJECTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    workBtn.addEventListener('click', (e) => {
        e.preventDefault();
        playlist = ALL_PROJECTS.slice(); // Work button shows every project
        workOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
        document.body.classList.add('work-overlay-active');
        currentIndex = 0;
        updateCarousel(false);
    });

    // open the Work overlay filtered to a category (used by the service labels)
    window.openWorkCategory = function (indices) {
        playlist = (indices && indices.length) ? indices.slice() : ALL_PROJECTS.slice();
        workOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
        document.body.classList.add('work-overlay-active');
        currentIndex = playlist[0];
        updateCarousel(false);
    };
    
    // Touch/Swipe support for mobile devices
    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;
    
    workOverlay.addEventListener('touchstart', (e) => {
        if (!workOverlay.classList.contains('active')) return;
        touchStartX = e.changedTouches[0].screenX;
        touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });
    
    workOverlay.addEventListener('touchend', (e) => {
        if (!workOverlay.classList.contains('active')) return;
        if (isScrolling) return;
        
        touchEndX = e.changedTouches[0].screenX;
        touchEndY = e.changedTouches[0].screenY;
        
        const diffX = touchStartX - touchEndX;
        const diffY = touchStartY - touchEndY;
        
        // Check if horizontal swipe is more significant than vertical
        if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 50) {
            isScrolling = true;
            
            if (diffX > 0) {
                // Swipe left = next project
                navProject(1);
            } else {
                // Swipe right = previous project
                navProject(-1);
            }
            
            updateCarousel(true);
            setTimeout(() => { isScrolling = false; }, 1200);
        }
    }, { passive: true });
    
    // Close Work overlay
    if (workClose) {
        workClose.addEventListener('click', () => {
            workOverlay.classList.remove('active');
            document.body.style.overflow = '';
            document.body.classList.remove('work-overlay-active');
        });
    }
    
    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && workOverlay.classList.contains('active')) {
            workClose.click();
        }
    });
}

// ===========================
// Contact Overlay
// ===========================
const contactOverlay = document.getElementById('contactOverlay');
const contactClose = document.getElementById('contactClose');
const contactBtns = document.querySelectorAll('a[href="#contact"]');

if (contactBtns.length > 0 && contactOverlay) {
    // Open Contact overlay
    contactBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            contactOverlay.classList.add('active');
            // Remove hash from URL to prevent navigation issues
            history.pushState("", document.title, window.location.pathname + window.location.search);
        });
    });
    
    // Close Contact overlay
    if (contactClose) {
        contactClose.addEventListener('click', () => {
            contactOverlay.classList.remove('active');
        });
    }
    
    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && contactOverlay.classList.contains('active')) {
            contactClose.click();
        }
    });
    
    // Handle URL hash on page load
    if (window.location.hash === '#contact') {
        // Remove the hash without page jump
        history.replaceState("", document.title, window.location.pathname + window.location.search);
    }
}

// ===========================
// Enhanced Button Ripple Effect
// ===========================
magneticButtons.forEach(button => {
    button.addEventListener('click', function(e) {
        const ripple = document.createElement('span');
        const rect = this.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const x = e.clientX - rect.left - size / 2;
        const y = e.clientY - rect.top - size / 2;
        
        ripple.style.cssText = `
            position: absolute;
            width: ${size}px;
            height: ${size}px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.3);
            left: ${x}px;
            top: ${y}px;
            transform: scale(0);
            animation: ripple 0.6s ease-out;
            pointer-events: none;
        `;
        
        this.appendChild(ripple);
        
        setTimeout(() => ripple.remove(), 600);
    });
});

// Add ripple animation to stylesheet dynamically
const style = document.createElement('style');
style.textContent = `
    @keyframes ripple {
        to {
            transform: scale(2);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// ===========================
// Anubis Image Scroll Zoom
// ===========================
const anubisImage = document.getElementById('anubisImage');
const anubisContainer = document.querySelector('.anubis-container');

if (anubisImage && anubisContainer) {
    let currentScale = 15;
    let targetScale = 15;
    const minScale = 5;
    const maxScale = 15;
    const zoomSpeed = 0.01;
    
    // Smooth animation loop
    function animate() {
        if (Math.abs(targetScale - currentScale) > 0.01) {
            currentScale += (targetScale - currentScale) * 0.1;
            anubisImage.style.transform = `scale(${currentScale})`;
        }
        requestAnimationFrame(animate);
    }
    
    // Start animation loop
    animate();
    
    // Handle mouse wheel scroll for zoom
    anubisContainer.addEventListener('wheel', (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        // Calculate zoom based on scroll direction
        const delta = -e.deltaY * zoomSpeed;
        targetScale = Math.max(minScale, Math.min(maxScale, targetScale + delta));
        
    }, { passive: false });
    
    anubisImage.addEventListener('wheel', (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        // Calculate zoom based on scroll direction
        const delta = -e.deltaY * zoomSpeed;
        targetScale = Math.max(minScale, Math.min(maxScale, targetScale + delta));
        
    }, { passive: false });
    
    // Visual feedback on hover
    anubisContainer.addEventListener('mouseenter', () => {
        anubisImage.style.filter = 'drop-shadow(0 0 60px rgba(99, 102, 241, 0.9))';
    });
    
    anubisContainer.addEventListener('mouseleave', () => {
        anubisImage.style.filter = 'drop-shadow(0 0 40px rgba(99, 102, 241, 0.6))';
    });
}

