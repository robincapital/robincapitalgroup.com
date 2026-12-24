/* RCG hero animation: time sweeps the Treasury surface 2006->2026, the tree grows with it,
   the robin glides the rising line; afterwards the tree sways and the robin hovers.
   Usage: <canvas data-hero-scene="hero_scene.json" data-base="hero_base_"> over the static <img>. */
(function () {
  var cv = document.querySelector('canvas[data-hero-scene]');
  if (!cv) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var ctx = cv.getContext('2d');
  var S, dim = new Image(), lit = new Image(), ready = 0, start = null, running = false, raf = 0;
  var INTRO = 11.0;            // seconds for sweep + growth + flight
  var pre = cv.getAttribute('data-base') || '';

  function ease(x) { return x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x); }
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  function resize() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  }

  // children lists for the limb tree
  var kids, landPos = null;
  function prep() {
    kids = S.limbs.map(function () { return []; });
    S.limbs.forEach(function (l, i) { if (l[0] >= 0) kids[l[0]].push(i); });
    // cumulative length along path for the robin
    var c = [0];
    for (var i = 1; i < S.path.length; i++) {
      var dx = S.path[i][0] - S.path[i - 1][0], dy = S.path[i][1] - S.path[i - 1][1];
      c.push(c[i - 1] + Math.sqrt(dx * dx + dy * dy));
    }
    S.cum = c;
  }

  function pathAt(q) {
    var L = S.cum[S.cum.length - 1] * q, i = 1;
    while (i < S.cum.length - 1 && S.cum[i] < L) i++;
    var a = S.path[i - 1], b = S.path[i], f = (L - S.cum[i - 1]) / Math.max(1e-6, S.cum[i] - S.cum[i - 1]);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0]), i];
  }

  function drawTree(g, t) {
    var D = S.D, byDepth = [], tips = [];
    for (var d = 0; d <= D; d++) byDepth.push([]);
    // trunk
    var th = S.trunkH * ease(clamp(g / 0.2)), gx = S.TX, gy = S.ground;
    var sc = 0.35 + 0.65 * ease(clamp(g / 0.6));         // the whole tree thickens as it grows
    ctx.beginPath();
    for (var k = 0; k <= 20; k++) { var u = k / 20, half = (14 + 18 * Math.pow(1 - u, 3)) * sc; ctx.lineTo(gx - half, gy - u * th); }
    for (k = 20; k >= 0; k--) { u = k / 20; half = (14 + 18 * Math.pow(1 - u, 3)) * sc; ctx.lineTo(gx + half, gy - u * th); }
    ctx.closePath(); ctx.fillStyle = '#d34a4e'; ctx.fill();
    if (g < 0.16) return;
    var gl = (g - 0.16) / 0.84 * (D + 1);                   // growth measured in levels
    var wind = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.1 + 1.0) * 0.25 + Math.sin(t * 0.37) * 0.4;
    function rec(i, x, y, ang0) {
      var l = S.limbs[i], d = l[4], lev = D - d, f = clamp(gl - lev);
      if (f <= 0) return;
      var sway = (cv.clientWidth < 700 ? 0.034 : 0.018) * wind * (1 + lev * 0.35) * (0.6 + 0.4 * Math.sin(t * 1.7 + i * 0.37));
      var ang = l[1] + sway + ang0, L = l[2] * ease(f), pts = [x, y], cx = x, cy = y;
      for (var s = 0; s < 3; s++) { var a = ang + l[5 + s]; cx += L / 3 * Math.cos(a); cy -= L / 3 * Math.sin(a); pts.push(cx, cy); }
      byDepth[d].push(pts, l[3] * sc);
      if (i === S.land) landPos = [cx, cy, f];
      var ch = kids[i];
      if (!ch.length) { if (f >= 1) tips.push(cx, cy); return; }
      for (var c = 0; c < ch.length; c++) rec(ch[c], cx, cy, ang0 + sway);
    }
    landPos = null;
    rec(0, gx, gy - th, 0);
    ctx.lineCap = 'round';
    for (d = D; d >= 0; d--) {
      var arr = byDepth[d]; if (!arr.length) continue;
      ctx.strokeStyle = S.cols[d];
      for (var j = 0; j < arr.length; j += 2) {
        var p = arr[j], w = arr[j + 1];
        ctx.lineWidth = Math.max(0.6, w);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]); ctx.lineTo(p[6], p[7]); ctx.stroke();
      }
    }
    if (tips.length) {
      var ta = clamp((g - 0.85) / 0.15);
      ctx.fillStyle = 'rgba(232,217,170,' + (0.05 * ta) + ')'; ctx.beginPath();
      for (j = 0; j < tips.length; j += 2) { ctx.moveTo(tips[j] + 4.5, tips[j + 1]); ctx.arc(tips[j], tips[j + 1], 4.5, 0, 6.283); }
      ctx.fill();
      ctx.fillStyle = 'rgba(232,217,170,' + (0.8 * ta) + ')'; ctx.beginPath();
      for (j = 0; j < tips.length; j += 2) { ctx.moveTo(tips[j] + 1.4, tips[j + 1]); ctx.arc(tips[j], tips[j + 1], 1.4, 0, 6.283); }
      ctx.fill();
    }
  }

  function drawRoots(sweepX) {
    S.anch.forEach(function (a) {
      var dx = a[0] - S.TX, reach = Math.abs(dx);
      var f = clamp(1 - (Math.abs(a[0] - S.TX) > 0 ? (a[0] < S.TX ? (a[0] - sweepX) : (a[0] - sweepX)) : 0) / 1);
      if (a[0] > sweepX) return;
      var d = reach / S.W, cx = S.TX + dx * 0.35, cy = S.ground + (a[1] - S.ground) * 0.1 + 40 + 60 * d;
      var grad = ctx.createLinearGradient(S.TX, S.ground, a[0], a[1]);
      grad.addColorStop(0, '#b5367a'); grad.addColorStop(1, '#f9a01b');
      ctx.strokeStyle = grad; ctx.globalAlpha = 0.85; ctx.lineWidth = Math.max(0.8, 3.0 - 2.2 * d);
      ctx.beginPath(); ctx.moveTo(S.TX, S.ground); ctx.quadraticCurveTo(cx, cy, a[0], a[1]); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(232,217,170,0.18)'; ctx.beginPath(); ctx.arc(a[0], a[1], 9, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(232,217,170,0.95)'; ctx.beginPath(); ctx.arc(a[0], a[1], 3, 0, 6.283); ctx.fill();
    });
  }

  function drawPath(q) {
    var end = pathAt(q)[3];
    ctx.setLineDash([2, 10]); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(212,175,55,0.18)';
    [-44, 44].forEach(function (o) {
      ctx.beginPath(); S.band.forEach(function (b, i) { if (b[0] <= S.path[end][0]) ctx.lineTo(b[0], b[1] + o); }); ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
    [[7, 'rgba(212,175,55,0.06)'], [1.8, 'rgba(212,175,55,0.9)']].forEach(function (s) {
      ctx.lineWidth = s[0]; ctx.strokeStyle = s[1]; ctx.beginPath();
      for (var i = 0; i < end; i++) ctx.lineTo(S.path[i][0], S.path[i][1]);
      var h = pathAt(q); ctx.lineTo(h[0], h[1]); ctx.stroke();
    });
    ctx.fillStyle = 'rgba(232,217,170,0.8)';
    for (var i = 0; i < end; i += 4) { ctx.beginPath(); ctx.arc(S.path[i][0], S.path[i][1], 1.6, 0, 6.283); ctx.fill(); }
  }

  // wing beat: robins flap in short bursts and glide in between
  function flap(t, flying) {
    var period = flying ? 2.8 : 4.2, beats = flying ? 3 : 2, rate = flying ? 3.6 : 2.8;
    var ph = t % period, burst = beats / rate * 1.0;
    if (ph > burst) return 1;                                     // gliding: wings level
    return 0.2 + 0.8 * (0.5 + 0.5 * Math.cos(ph * rate * 6.283)); // 1 = up, -0.6 = down stroke
  }
  var WING_ROOT = [[-0.017, -0.033], [0.142, -0.092]];
  function drawRobin(x, y, rot, t, flying) {
    var f = flap(t, true), down = flying * (0.35 + 0.65 * f) + (1 - flying) * 0.45;   // folded = 45%
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(S.robinScale, S.robinScale);
    ctx.fillStyle = '#C9A227';
    S.robin.forEach(function (poly, k) {
      ctx.beginPath();
      poly.forEach(function (p, i) {
        var px = p[0], py = p[1];
        if (k < 2) { var r = WING_ROOT[k]; py = r[1] + (py - r[1]) * down; px = r[0] + (px - r[0]) * (0.85 + 0.15 * Math.abs(down)); }
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      });
      ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineWidth = 0.07; ctx.strokeStyle = '#0A0A0A'; ctx.stroke();   // keeps it readable over branches
      ctx.fill();
    });
    ctx.restore();
  }

  function frame(now) {
    if (!running) return;
    if (start === null) start = now;
    render((now - start) / 1000);
    raf = requestAnimationFrame(frame);
  }

  function render(t) {
    // cover-fit, centred (matches the static image's object-fit: cover)
    var k = Math.max(cv.width / S.W, cv.height / S.H), offx = (cv.width - S.W * k) / 2, offy = (cv.height - S.H * k) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0A0A0A'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(k, 0, 0, k, offx, offy);
    var g = clamp(t / INTRO), sweep = ease(g), x0 = 0, sweepX = x0 + (S.W - x0) * sweep;
    // ground: dim everywhere, lit up to the sweep
    ctx.drawImage(dim, 0, 0, S.W, S.H);
    if (sweepX > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, sweepX, S.H); ctx.clip(); ctx.drawImage(lit, 0, 0, S.W, S.H); ctx.restore();
    }
    if (g < 1) {
      var gr = ctx.createLinearGradient(sweepX - 60, 0, sweepX + 4, 0);
      gr.addColorStop(0, 'rgba(232,217,170,0)'); gr.addColorStop(1, 'rgba(232,217,170,0.10)');
      ctx.fillStyle = gr; ctx.fillRect(sweepX - 60, S.ground + 4, 64, S.H - S.ground - 100);
      // year counter rides the sweep
      var yrs = S.years, yv = 2006;
      for (var i = 0; i < yrs.length - 1; i++) if (sweepX >= yrs[i][1]) yv = yrs[i][0] + (yrs[i + 1][0] - yrs[i][0]) * clamp((sweepX - yrs[i][1]) / (yrs[i + 1][1] - yrs[i][1]));
      if (sweepX < yrs[0][1]) yv = 2006 + (yrs[0][0] - 2006) * clamp(sweepX / yrs[0][1]);
      if (sweepX > yrs[yrs.length - 1][1]) yv = Math.min(2026, yrs[yrs.length - 1][0] + 4 * (sweepX - yrs[yrs.length - 1][1]) / (S.W - yrs[yrs.length - 1][1]));
      ctx.fillStyle = 'rgba(212,175,55,' + (0.75 * Math.min(1, (1 - g) * 6)) + ')';
      ctx.font = '22px "DejaVu Sans Mono", ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillText(String(Math.floor(yv)), Math.min(Math.max(sweepX, 40), S.W - 40), S.ground - 14);
    } else {
      // idle: a soft glint travels the surface every 14 s
      var ph = ((t - INTRO) % 14) / 14, gx = -200 + (S.W + 400) * ph;
      var gr2 = ctx.createLinearGradient(gx - 140, 0, gx + 140, 0);
      gr2.addColorStop(0, 'rgba(232,217,170,0)'); gr2.addColorStop(0.5, 'rgba(232,217,170,0.05)'); gr2.addColorStop(1, 'rgba(232,217,170,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr2; ctx.fillRect(gx - 140, S.ground + 4, 280, S.H - S.ground - 100); ctx.restore();
    }
    drawRoots(sweepX);
    drawTree(ease(clamp(g * 1.02)), t);
    var q = ease(clamp((t - 0.6) / (INTRO - 0.6)));
    drawPath(Math.max(q, 0.001));
    var h = pathAt(Math.max(q, 0.001)), bob = Math.sin(t * 2.4) * 2.5;
    var LAND0 = INTRO, LAND1 = INTRO + 2.6, perchOff = 13;
    if (q < 1) {
      drawRobin(h[0] + 60 * q, h[1] - 12 * q + bob - 1.5 * (1 - flap(t, true)), h[2] * 0.6 + Math.sin(t * 1.1) * 0.03, t, 1);
    } else if (landPos) {
      var sx0 = h[0] + 60, sy0 = h[1] - 12, tx = landPos[0], ty = landPos[1] - perchOff;
      var u = clamp((t - LAND0) / (LAND1 - LAND0)), e = ease(u);
      if (u < 1) {
        // short rising glide to the branch: control point keeps it from dipping
        var cx = (sx0 + tx) / 2, cy = Math.min(sy0, ty) - 30;
        var x = (1 - e) * (1 - e) * sx0 + 2 * (1 - e) * e * cx + e * e * tx;
        var y = (1 - e) * (1 - e) * sy0 + 2 * (1 - e) * e * cy + e * e * ty;
        var fold = clamp((u - 0.75) / 0.25);                     // wings fold on touchdown
        drawRobin(x, y + Math.sin(t * 2.4) * 2 * (1 - u), -0.12 * (1 - u), t, 1 - fold);
      } else {
        // perched: rides the branch, wings folded, an occasional small head tilt
        var p6 = (t - LAND1) % 7, tilt = p6 < 0.9 ? Math.sin(p6 / 0.9 * Math.PI) * 0.08 : 0;
        drawRobin(tx, ty, tilt, t, 0);
      }
    }
  }

  function go() {
    if (ready >= 3 && cv.style.opacity !== '1') { resize(); render(elapsed); cv.style.opacity = '1'; }   // show the opening frame right away
    if (!inView || document.hidden) return;
    if (hiddenAt && elapsed > INTRO && Date.now() - hiddenAt > 8000) elapsed = 0;   // replay the intro after time away
    hiddenAt = 0;
    if (ready < 3) return;
    cv.style.opacity = '1';
    if (!running) { running = true; raf = requestAnimationFrame(frame); }
  }
  function stop() { if (running) hiddenAt = Date.now(); running = false; cancelAnimationFrame(raf); if (start !== null) start = null, paused = true; }
  var paused = false, elapsed = 0, hiddenAt = 0, inView = false;
  // keep time continuous across pauses
  var _frame = frame;
  frame = function (now) {
    if (!running) return;
    if (start === null) start = now - elapsed * 1000;
    elapsed = (now - start) / 1000;
    render(elapsed);
    raf = requestAnimationFrame(frame);
  };

  window.__rcgHeroRender = function (t) { running = false; cancelAnimationFrame(raf); resize(); render(t); };   // for previews / testing

  fetch(cv.getAttribute('data-hero-scene')).then(function (r) { return r.json(); }).then(function (j) {
    S = j; prep(); ready++; resize(); go();
  });
  dim.onload = lit.onload = function () { ready++; go(); };
  dim.src = pre + 'base_dim.webp'; lit.src = pre + 'base_lit.webp';
  window.addEventListener('resize', function () { if (S) resize(); });
  if (!('IntersectionObserver' in window)) inView = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { es.forEach(function (e) { inView = e.intersectionRatio >= 0.5; if (inView) go(); else stop(); }); }, { threshold: [0, 0.5] }).observe(cv);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else go(); });
})();
