/*
 * Úvodní animace stránek Kryštofa Hanče
 * --------------------------------------
 * 1) Fotka se zobrazí přes celou obrazovku (stejný výřez jako hlavička).
 * 2) Vybrané objekty z fotky (zářivky, válec, vzduchotechnika, žebřík...)
 *    se utrhnou a spadnou.
 * 3) Zbytek fotky se roztříští na střepy, které padají od okrajů ke středu
 *    a rozpadají se na prach.
 * 4) Pod nimi se z rozmazání vynoří hlavička, menu a obsah stránky.
 *
 * Spouští se jen tehdy, když inline skript v <head> přidá třídu "intro-active".
 * Bez závislostí, funguje i při otevření přes file://.
 */
(function () {
    'use strict';

    var root = document.documentElement;
    if (!root.classList.contains('intro-active')) return;

    /* ---------- Nastavení ---------- */
    var IMG_SRC = 'foto_uvod.jpg';
    var IMG_W = 960, IMG_H = 1280;   // souřadnice polygonů níže jsou v pixelech fotky
    var BG_POS_Y = 0.4;              // stejně jako "background-position: center 40%" v hlavičce
    var FOCUS = [440, 480];          // obličej - střepy kolem něj padají poslední
    var STORAGE_KEY = 'khIntroSeen';

    // časování (ms od startu)
    var OBJ_START = 350, OBJ_STAGGER = 160, SHAKE = 260;
    var SHATTER_AT = 1700, SHATTER_SPREAD = 1500;
    var REVEAL_AT = SHATTER_AT + 500;

    // Objekty vyříznuté z fotky (polygony v souřadnicích 960 × 1280), v pořadí utržení
    var OBJECTS = [
        { name: 'válec',            poly: [[855,0],[960,0],[960,118],[915,138],[862,132],[855,110]] },
        { name: 'zářivka vlevo',    poly: [[0,8],[238,62],[234,106],[0,50]] },
        { name: 'zářivka uprostřed',poly: [[582,312],[750,348],[746,380],[578,348]] },
        { name: 'zářivka 2',        poly: [[0,148],[130,178],[126,208],[0,182]] },
        { name: 'vzduchotechnika',  poly: [[18,345],[55,300],[110,318],[128,345],[122,420],[118,495],[88,495],[86,420],[60,400],[20,400]] },
        { name: 'žluté potrubí',    poly: [[870,345],[900,318],[960,312],[960,330],[910,340],[895,420],[880,615],[862,612],[872,420]] },
        { name: 'žebřík',           poly: [[0,598],[428,238],[452,252],[12,645],[0,650]] },
        { name: 'hadice na zemi',   poly: [[90,1085],[150,1000],[215,945],[242,955],[240,1050],[180,1120],[140,1160],[100,1165],[86,1130]], jump: true }
    ];

    /* ---------- DOM ---------- */
    var overlay = document.createElement('div');
    overlay.id = 'intro';
    overlay.setAttribute('aria-hidden', 'true');
    var canvas = document.createElement('canvas');
    var skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'intro-skip';
    skipBtn.textContent = 'Přeskočit';
    overlay.appendChild(canvas);
    overlay.appendChild(skipBtn);
    document.body.appendChild(overlay);

    var ctx = canvas.getContext('2d');
    var W, H, dpr, dw, dh, offX, offY;
    var base, objects = [], shards = [], dust = [];
    var t0 = 0, last = 0, rafId = 0, finished = false, revealed = false;

    /* ---------- Pomocné funkce ---------- */
    function rand(a, b) { return a + Math.random() * (b - a); }
    function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function toScreen(p) { return [offX + p[0] / IMG_W * dw, offY + p[1] / IMG_H * dh]; }

    function makeCanvas(w, h) {
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.ceil(w * dpr));
        c.height = Math.max(1, Math.ceil(h * dpr));
        return c;
    }

    function tracePath(c, pts) {
        c.beginPath();
        c.moveTo(pts[0][0], pts[0][1]);
        for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
        c.closePath();
    }

    function centroid(pts) {
        var x = 0, y = 0;
        for (var i = 0; i < pts.length; i++) { x += pts[i][0]; y += pts[i][1]; }
        return [x / pts.length, y / pts.length];
    }

    // Předkreslí kousek (polygon) do vlastního malého plátna - kreslení pak stojí jen jedno drawImage
    function makePiece(pts, drawSource, outline) {
        var c0 = centroid(pts);
        // lehce zvětšit polygon, aby mezi střepy nebyly vidět švy
        var grown = pts.map(function (p) {
            var dx = p[0] - c0[0], dy = p[1] - c0[1];
            var d = Math.sqrt(dx * dx + dy * dy) || 1;
            return [p[0] + dx / d * 0.9, p[1] + dy / d * 0.9];
        });
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        grown.forEach(function (p) {
            if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
            if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
        });
        minX = Math.floor(minX) - 1; minY = Math.floor(minY) - 1;
        var bw = Math.ceil(maxX - minX) + 2, bh = Math.ceil(maxY - minY) + 2;
        var c = makeCanvas(bw, bh), cx = c.getContext('2d');
        cx.scale(dpr, dpr);
        cx.translate(-minX, -minY);
        tracePath(cx, grown);
        cx.save();
        cx.clip();
        drawSource(cx);
        if (outline) {
            cx.lineWidth = 2;
            cx.strokeStyle = 'rgba(30, 25, 20, 0.35)';
            cx.stroke();
        }
        cx.restore();
        return {
            c: c, bw: bw, bh: bh, pts: pts,
            x0: c0[0], y0: c0[1], ox: minX - c0[0], oy: minY - c0[1]
        };
    }

    function drawPiece(p, x, y, rot, scale, alpha) {
        if (alpha <= 0) return;
        var cos = Math.cos(rot) * scale * dpr, sin = Math.sin(rot) * scale * dpr;
        ctx.globalAlpha = alpha;
        ctx.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
        ctx.drawImage(p.c, p.ox, p.oy, p.bw, p.bh);
    }

    function randomPointInTriangle(t) {
        var r1 = Math.random(), r2 = Math.random();
        if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
        return [
            t[0][0] + r1 * (t[1][0] - t[0][0]) + r2 * (t[2][0] - t[0][0]),
            t[0][1] + r1 * (t[1][1] - t[0][1]) + r2 * (t[2][1] - t[0][1])
        ];
    }

    // Prachová zrnka = drobné výřezy fotky, které se rozplývají
    function emitDust(pts, count, x, y, gravity, spread) {
        var tris = [];
        for (var i = 1; i < pts.length - 1; i++) tris.push([pts[0], pts[i], pts[i + 1]]);
        for (var k = 0; k < count; k++) {
            var s = randomPointInTriangle(tris[(Math.random() * tris.length) | 0]);
            var size = rand(2, 5.5);
            dust.push({
                sx: Math.min(Math.max(s[0], 0), W - size), sy: Math.min(Math.max(s[1], 0), H - size),
                x: s[0] + (x || 0), y: s[1] + (y || 0), size: size,
                vx: rand(-spread, spread), vy: gravity ? rand(-60, 20) : rand(-45, -5),
                g: gravity || 0, age: 0, life: rand(0.7, 1.5)
            });
        }
    }

    /* ---------- Příprava scény ---------- */
    function setup(img) {
        W = window.innerWidth; H = window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);

        var s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        dw = img.naturalWidth * s; dh = img.naturalHeight * s;
        offX = (W - dw) / 2; offY = (H - dh) * BG_POS_Y;

        var objPolys = OBJECTS.map(function (o) { return o.poly.map(toScreen); });

        // podklad: fotka s tmavými „šrámy" v místech, odkud objekty spadnou
        base = makeCanvas(W, H);
        var b = base.getContext('2d');
        b.scale(dpr, dpr);
        b.drawImage(img, offX, offY, dw, dh);
        b.fillStyle = 'rgba(25, 22, 18, 0.55)';
        objPolys.forEach(function (pts) { tracePath(b, pts); b.fill(); });

        // objekty
        objects = OBJECTS.map(function (o, i) {
            var p = makePiece(objPolys[i], function (c) { c.drawImage(img, offX, offY, dw, dh); }, true);
            p.detach = OBJ_START + i * OBJ_STAGGER;
            p.vx = rand(-50, 50);
            p.vy = o.jump ? -520 : rand(-40, 0);
            p.vr = rand(-1.8, 1.8) * (o.jump ? 1.6 : 1);
            p.dusted = false;
            p.done = false;
            return p;
        });

        // střepy: nepravidelná mřížka rozdělená na trojúhelníky
        var cell = Math.max(70, Math.min(140, Math.min(W, H) / 7));
        var cols = Math.max(2, Math.round(W / cell)), rows = Math.max(2, Math.round(H / cell));
        var cw = W / cols, ch = H / rows, grid = [];
        for (var r = 0; r <= rows; r++) {
            grid[r] = [];
            for (var c = 0; c <= cols; c++) {
                var jx = (c > 0 && c < cols) ? rand(-0.35, 0.35) * cw : 0;
                var jy = (r > 0 && r < rows) ? rand(-0.35, 0.35) * ch : 0;
                grid[r][c] = [c * cw + jx, r * ch + jy];
            }
        }
        var focus = toScreen(FOCUS);
        var maxDist = Math.sqrt(Math.max(focus[0], W - focus[0]) * Math.max(focus[0], W - focus[0]) +
                                Math.max(focus[1], H - focus[1]) * Math.max(focus[1], H - focus[1]));
        shards = [];
        for (r = 0; r < rows; r++) {
            for (c = 0; c < cols; c++) {
                var a = grid[r][c], bb = grid[r][c + 1], cc = grid[r + 1][c + 1], d = grid[r + 1][c];
                var tris = Math.random() < 0.5 ? [[a, bb, cc], [a, cc, d]] : [[a, bb, d], [bb, cc, d]];
                tris.forEach(function (t) {
                    var p = makePiece(t, function (cx) { cx.drawImage(base, 0, 0, W, H); }, false);
                    var dx = p.x0 - focus[0], dy = p.y0 - focus[1];
                    var dist = Math.sqrt(dx * dx + dy * dy) / maxDist;
                    p.delay = (1 - dist) * SHATTER_SPREAD + rand(0, 280);
                    p.vx = (p.x0 - W / 2) / W * 140 + rand(-40, 40);
                    p.vy = rand(-70, 15);
                    p.vr = rand(-2.6, 2.6);
                    p.life = rand(0.85, 1.25);
                    p.dusted = false;
                    shards.push(p);
                });
            }
        }
    }

    /* ---------- Animace ---------- */
    function frame(now) {
        if (finished) return;
        if (!t0) { t0 = now; last = now; }
        var t = now - t0;
        var dt = Math.min(0.05, (now - last) / 1000);
        last = now;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 1) podklad / střepy
        var falling = [], alive = 0;
        if (t < SHATTER_AT) {
            ctx.drawImage(base, 0, 0);
        } else {
            if (!overlay.classList.contains('intro-transparent')) overlay.classList.add('intro-transparent');
            for (var i = 0; i < shards.length; i++) {
                var s = shards[i];
                var age = (t - SHATTER_AT - s.delay) / 1000;
                if (age <= 0) { drawPiece(s, s.x0, s.y0, 0, 1, 1); alive++; continue; }
                if (age < s.life) { falling.push(s); alive++; }
            }
            for (i = 0; i < falling.length; i++) {
                s = falling[i];
                age = (t - SHATTER_AT - s.delay) / 1000;
                if (!s.dusted) { s.dusted = true; emitDust(s.pts, 4, 0, 0, 0, 30); }
                var k = age / s.life;
                drawPiece(s,
                    s.x0 + s.vx * age,
                    s.y0 + s.vy * age + 0.5 * 1500 * age * age,
                    s.vr * age, 1 - 0.25 * k, 1 - Math.pow(k, 1.5));
            }
        }

        // 2) objekty
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        for (i = 0; i < objects.length; i++) {
            var o = objects[i];
            if (o.done) continue;
            alive++;
            var since = t - o.detach;
            if (since < 0) {
                ctx.shadowBlur = 0;
                drawPiece(o, o.x0, o.y0, 0, 1, 1);
            } else if (since < SHAKE) {
                ctx.shadowBlur = 6 * dpr;
                drawPiece(o, o.x0 + rand(-2, 2), o.y0 + rand(-1.5, 1.5), rand(-0.012, 0.012), 1, 1);
            } else {
                age = (since - SHAKE) / 1000;
                if (!o.dusted) {
                    o.dusted = true;
                    emitDust(o.pts, 14, 0, 0, 900, 40);   // opadávající omítka
                }
                var a = 1 - clamp01((age - 0.4) / 0.55);
                if (a <= 0) { o.done = true; continue; }
                ctx.shadowBlur = 16 * dpr;
                ctx.shadowOffsetY = 8 * dpr;
                drawPiece(o,
                    o.x0 + o.vx * age,
                    o.y0 + o.vy * age + 0.5 * 2000 * age * age,
                    o.vr * age, 1 + 0.06 * clamp01(age * 2), a);
                ctx.shadowOffsetY = 0;
            }
        }
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';

        // 3) prach
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        for (i = dust.length - 1; i >= 0; i--) {
            var p = dust[i];
            p.age += dt;
            if (p.age >= p.life) { dust.splice(i, 1); continue; }
            p.vy += p.g * dt;
            p.x += p.vx * dt; p.y += p.vy * dt;
            ctx.globalAlpha = 0.9 * (1 - p.age / p.life);
            var sz = p.size * (1 - 0.5 * p.age / p.life);
            ctx.drawImage(base, p.sx * dpr, p.sy * dpr, p.size * dpr, p.size * dpr, p.x, p.y, sz, sz);
        }
        alive += dust.length;

        if (!revealed && t >= REVEAL_AT) reveal();

        if (t > SHATTER_AT && alive === 0) { finish(); return; }
        rafId = requestAnimationFrame(frame);
    }

    /* ---------- Start / konec ---------- */
    function reveal() {
        revealed = true;
        root.classList.add('intro-reveal');
    }

    function finish() {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(rafId);
        try { sessionStorage.setItem(STORAGE_KEY, '1'); } catch (e) { /* nevadí */ }
        if (!revealed) reveal();
        overlay.classList.add('intro-done');
        root.classList.remove('intro-active');
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', onResize);
        setTimeout(function () {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }, 600);
    }

    function onKey(e) {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
    }

    var startW = window.innerWidth;
    function onResize() {
        // při změně šířky (otočení mobilu apod.) animaci raději ukončit
        if (Math.abs(window.innerWidth - startW) > 40) finish();
    }

    overlay.addEventListener('click', finish);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);

    var img = new Image();
    var safety = setTimeout(finish, 5000);   // když se fotka nenačte, stránku neblokovat
    img.onload = function () {
        clearTimeout(safety);
        try {
            setup(img);
        } catch (e) {
            finish();
            return;
        }
        rafId = requestAnimationFrame(frame);
    };
    img.onerror = function () { clearTimeout(safety); finish(); };
    img.src = IMG_SRC;
})();
