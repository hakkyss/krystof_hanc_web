/*
 * Živá fotka v hlavičce úvodní stránky
 * ------------------------------------
 *  - zářivka uprostřed svítí a jednou za čas zabliká jako vadná trubice
 *  - visící stříbrná trubka vzduchotechniky vlevo se jemně kývá
 *
 * Fotka se kreslí na <canvas> uvnitř <header> a napodobuje původní CSS pozadí
 * (background-size: cover; background-position: center 40%; background-attachment: fixed).
 * Když se něco nenačte nebo má návštěvník zapnuté omezení animací,
 * zůstane původní statické pozadí z CSS.
 */
(function () {
    'use strict';

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var header = document.querySelector('header');
    if (!header || reduce) return;

    /* ---------- Nastavení ---------- */
    var IMG_W = 960, IMG_H = 1280;      // všechny souřadnice níže jsou v pixelech fotky
    var BG_POS_Y = 0.4;                 // "center 40%"

    var PIPE = {
        src: 'anim_trubka.png',          // vyříznutá trubka (průhledné pozadí)
        x: 44, y: 296,                   // kde výřez leží ve fotce
        pivotX: 64, pivotY: 303,         // bod zavěšení u stropu
        amplitude: 2,                    // výchylka ve stupních
        period: 5.6                      // délka jednoho kyvu tam a zpět (s)
    };
    var PATCH = { src: 'anim_trubka_pozadi.png', x: 24, y: 286 };   // pozadí bez trubky

    var LAMP = {
        // obrys celé zářivky (podle modrého výřezu)
        poly: [[583, 322], [605, 323.5], [748, 369], [743.5, 378], [733.5, 380], [639, 355], [580.5, 336.5]],
        cx: 665, cy: 351,                // střed záře
        angle: 0.28,                     // sklon zářivky (rad)
        glowW: 200, glowH: 80,           // velikost záře
        fill: 0.28,                      // průhlednost svítící trubice (0–1)
        glow: 0.3,                       // síla záře kolem
        minPause: 4, maxPause: 10        // jak často bliká (s)
    };

    var EYES = {
        points: [[417.5, 499], [459, 506.5]],   // zorničky
        lead: 0.6,                       // o kolik sekund dřív se rozsvítí než zablikne zářivka
        hold: 0.35                       // jak dlouho svítí po návratu světla
    };

    /* ---------- Načtení obrázků ---------- */
    function load(src) {
        return new Promise(function (resolve, reject) {
            var im = new Image();
            im.onload = function () { resolve(im); };
            im.onerror = reject;
            im.src = src;
        });
    }

    Promise.all([load('foto_uvod.jpg'), load(PIPE.src), load(PATCH.src)])
        .then(function (imgs) { start(imgs[0], imgs[1], imgs[2]); })
        .catch(function () { /* necháme statické CSS pozadí */ });

    function rand(a, b) { return a + Math.random() * (b - a); }

    /* ---------- Blikání zářivky ---------- */
    // Sekvence úrovní jasu: [trvání v s, jas 0..1]
    function flickerSequence() {
        var seq = [], n = 2 + Math.floor(Math.random() * 5);
        for (var i = 0; i < n; i++) {
            seq.push([rand(0.03, 0.12), rand(0, 0.15)]);   // zhasne
            seq.push([rand(0.04, 0.16), rand(0.6, 1)]);    // chytne
        }
        if (Math.random() < 0.35) {                        // občas chvíli nesvítí vůbec
            seq.push([rand(0.4, 1.1), 0]);
            seq.push([0.05, 0.8], [0.06, 0.1]);
        }
        seq.push([0.01, 1]);
        return seq;
    }

    function start(photo, pipeImg, patchImg) {
        var canvas = document.createElement('canvas');
        canvas.className = 'foto-animace';
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;z-index:0;pointer-events:none;';
        header.style.position = 'relative';
        header.style.overflow = 'hidden';
        // obsah hlavičky (nadpis apod.) nad plátno
        Array.prototype.forEach.call(header.children, function (el) {
            if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
            el.style.zIndex = '1';
        });
        header.insertBefore(canvas, header.firstChild);
        var ctx = canvas.getContext('2d');

        var level = 1, target = 1;
        var nextFlicker = rand(1.5, 3);   // první zablikání brzy po otevření
        var seq = null, seqIdx = 0, seqT = 0;
        var eyes = 0, eyesHold = 0;
        var last = 0;

        function frame(now) {
            requestAnimationFrame(frame);
            var t = now / 1000;
            var dt = last ? Math.min(0.05, t - last) : 0;
            last = t;

            var rect = header.getBoundingClientRect();
            if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;  // hlavička není vidět

            /* velikost plátna */
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            var cw = header.clientWidth, ch = header.clientHeight;
            var pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
            if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }

            /* výřez jako background-attachment: fixed + cover (vůči oknu prohlížeče) */
            var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
            var s = Math.max(vw / IMG_W, vh / IMG_H);
            var offX = (vw - IMG_W * s) / 2 - rect.left;
            var offY = (vh - IMG_H * s) * BG_POS_Y - rect.top;

            /* stav zářivky */
            if (seq) {
                seqT += dt;
                while (seq && seqT >= seq[seqIdx][0]) {
                    seqT -= seq[seqIdx][0];
                    seqIdx++;
                    if (seqIdx >= seq.length) {
                        seq = null;
                        nextFlicker = rand(LAMP.minPause, LAMP.maxPause);
                        eyesHold = EYES.hold;
                    }
                }
                target = seq ? seq[seqIdx][1] : 1;
            } else {
                nextFlicker -= dt;
                target = 0.96 + Math.random() * 0.04;   // jemné „bzučení“
                if (nextFlicker <= 0) { seq = flickerSequence(); seqIdx = 0; seqT = 0; }
            }
            level += (target - level) * Math.min(1, dt * 45);

            /* oči: rozsvítí se těsně před výpadkem světla, zhasnou chvíli po návratu */
            if (eyesHold > 0) eyesHold -= dt;
            var eyesOn = seq || (nextFlicker <= EYES.lead) || eyesHold > 0;
            eyes += ((eyesOn ? 1 : 0) - eyes) * Math.min(1, dt * (eyesOn ? 7 : 3));

            /* kreslení – vše v souřadnicích fotky */
            ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * offX, dpr * offY);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
            ctx.drawImage(photo, 0, 0, IMG_W, IMG_H);
            ctx.drawImage(patchImg, PATCH.x, PATCH.y);

            // zářivka
            if (level > 0.01) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.beginPath();
                LAMP.poly.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
                ctx.closePath();
                ctx.fillStyle = 'rgba(225, 240, 255,' + (LAMP.fill * level) + ')';
                ctx.fill();

                ctx.globalCompositeOperation = 'screen';
                ctx.save();
                ctx.translate(LAMP.cx, LAMP.cy);
                ctx.rotate(LAMP.angle);
                ctx.scale(1, LAMP.glowH / LAMP.glowW);
                var g = ctx.createRadialGradient(0, 0, 0, 0, 0, LAMP.glowW);
                g.addColorStop(0, 'rgba(215, 232, 255,' + (LAMP.glow * level) + ')');
                g.addColorStop(0.35, 'rgba(200, 222, 255,' + (LAMP.glow * 0.4 * level) + ')');
                g.addColorStop(1, 'rgba(200, 222, 255, 0)');
                ctx.fillStyle = g;
                ctx.fillRect(-LAMP.glowW, -LAMP.glowW, LAMP.glowW * 2, LAMP.glowW * 2);
                ctx.restore();
            }

            // kývající se trubka
            var ph1 = t / PIPE.period * Math.PI * 2;
            var angle = PIPE.amplitude * Math.PI / 180 * (Math.sin(ph1) + 0.2 * Math.sin(ph1 * 2.3 + 1.1));
            ctx.globalCompositeOperation = 'source-over';
            ctx.save();
            ctx.translate(PIPE.pivotX, PIPE.pivotY);
            ctx.rotate(angle);
            ctx.drawImage(pipeImg, PIPE.x - PIPE.pivotX, PIPE.y - PIPE.pivotY);
            ctx.restore();

            // místnost lehce ztmavne, když zářivka zhasne
            ctx.globalCompositeOperation = 'multiply';
            var dim = (1 - level) * 0.07;
            if (dim > 0.002) {
                ctx.fillStyle = 'rgba(60, 60, 70,' + dim + ')';
                ctx.fillRect(0, 0, IMG_W, IMG_H);
            }

            // svítící oči
            if (eyes > 0.01) {
                var e = eyes * (0.88 + Math.random() * 0.12);
                ctx.globalCompositeOperation = 'lighter';
                EYES.points.forEach(function (p) { drawEye(ctx, p[0], p[1], e); });
            }
            ctx.globalCompositeOperation = 'source-over';
        }

        function radial(c, r, stops) {
            var g = c.createRadialGradient(0, 0, 0, 0, 0, r);
            stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
            c.fillStyle = g;
            c.fillRect(-r, -r, r * 2, r * 2);
        }

        // červená záře se svislým paprskem (souřadnice fotky)
        function drawEye(c, x, y, a) {
            c.save();
            c.translate(x, y);
            // měkká záře
            radial(c, 22, [[0, 'rgba(255, 40, 30,' + 0.55 * a + ')'], [0.3, 'rgba(230, 20, 20,' + 0.22 * a + ')'], [1, 'rgba(200, 0, 0, 0)']]);
            // jádro
            radial(c, 5, [[0, 'rgba(255, 230, 220,' + 0.95 * a + ')'], [0.35, 'rgba(255, 70, 50,' + 0.85 * a + ')'], [1, 'rgba(255, 0, 0, 0)']]);
            // svislý paprsek
            c.save();
            c.scale(0.05, 1);
            radial(c, 60, [[0, 'rgba(255, 60, 50,' + 0.7 * a + ')'], [0.5, 'rgba(255, 20, 20,' + 0.18 * a + ')'], [1, 'rgba(255, 0, 0, 0)']]);
            c.restore();
            // krátký vodorovný paprsek
            c.scale(1, 0.06);
            radial(c, 16, [[0, 'rgba(255, 60, 50,' + 0.45 * a + ')'], [1, 'rgba(255, 0, 0, 0)']]);
            c.restore();
        }
        requestAnimationFrame(frame);
    }
})();
