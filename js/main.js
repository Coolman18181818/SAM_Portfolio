/* =========================================================
   SAM · portfolio — main effects
   ---------------------------------------------------------
   ⚙️ CONFIG — when your Dreamina / Seedance files are ready,
   only change the values in this block.
   ========================================================= */
const CONFIG = {
  hero: {
    dark:   'assets/hero/dark.jpg',    // Image A (moody base layer)
    bright: 'assets/hero/bright.jpg',  // Image B (revealed by the cursor)
    brush: 190,                        // reveal circle radius (px)
    fade: 0.035,                       // how fast revealed areas close again (0 = never)
  },
  story: {
    // Option 1 (smoothest): frames extracted with ffmpeg → assets/scroll/frames/0001.jpg …
    frames: { count: 121, path: 'assets/scroll/frames/', ext: '.jpg', pad: 4 },
    // Option 2: the raw Seedance video (used if frames.count is 0)
    video: 'assets/scroll/story.mp4',
    // If neither exists, an animated placeholder city is drawn.
  },
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
function drawCover(ctx, img, w, h, ox = 0, oy = 0, zoom = 1) {
  const iw = img.videoWidth || img.naturalWidth || img.width, ih = img.videoHeight || img.naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * s, dh = ih * s;
  ctx.drawImage(img, (w - dw) / 2 + ox, (h - dh) / 2 + oy, dw, dh);
}

/* ---------------- custom cursor dot ---------------- */
const dot = $('.cursor-dot');
addEventListener('mousemove', e => {
  dot.style.opacity = 1;
  dot.style.left = e.clientX + 'px';
  dot.style.top = e.clientY + 'px';
});
$$('a, button, .card, canvas#dodgeCanvas').forEach(el => {
  el.addEventListener('mouseenter', () => dot.classList.add('big'));
  el.addEventListener('mouseleave', () => dot.classList.remove('big'));
});

/* =========================================================
   HERO — cursor reveals the bright world under the dark one
   ========================================================= */
(async function hero() {
  const cv = $('#heroCanvas'), ctx = cv.getContext('2d');
  const hero = $('.hero');
  let dark, bright;
  try { [dark, bright] = await Promise.all([loadImage(CONFIG.hero.dark), loadImage(CONFIG.hero.bright)]); }
  catch { hero.style.background = 'linear-gradient(#0b0f24,#2a1240)'; return; }

  const mask = document.createElement('canvas'), mctx = mask.getContext('2d');
  const layer = document.createElement('canvas'), lctx = layer.getContext('2d');
  let W = 0, H = 0;
  const DPR = Math.min(devicePixelRatio || 1, 1.5);
  function resize() {
    W = cv.width = mask.width = layer.width = Math.round(hero.clientWidth * DPR);
    H = cv.height = mask.height = layer.height = Math.round(hero.clientHeight * DPR);
  }
  resize(); addEventListener('resize', resize);

  const target = { x: 0.5, y: 0.55 }, cur = { x: 0.5, y: 0.55 };
  let lastMove = 0, inside = false;
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    target.x = (e.clientX - r.left) / r.width;
    target.y = (e.clientY - r.top) / r.height;
    lastMove = performance.now(); inside = true;
  });
  hero.addEventListener('pointerleave', () => inside = false);

  const nameL = $('.hn-left'), nameR = $('.hn-right');
  let t0 = performance.now();

  function frame(now) {
    const t = (now - t0) / 1000;
    // idle → let the light wander by itself so people discover the effect
    if (!inside || now - lastMove > 2500) {
      target.x = 0.5 + Math.cos(t * 0.6) * 0.28;
      target.y = 0.55 + Math.sin(t * 0.9) * 0.16;
    }
    cur.x = lerp(cur.x, target.x, 0.12);
    cur.y = lerp(cur.y, target.y, 0.12);

    // paint reveal brush into the mask, slowly fade old strokes
    mctx.globalCompositeOperation = 'destination-out';
    mctx.fillStyle = `rgba(0,0,0,${CONFIG.hero.fade})`;
    mctx.fillRect(0, 0, W, H);
    mctx.globalCompositeOperation = 'source-over';
    const r = CONFIG.hero.brush * DPR * (1 + Math.sin(t * 2) * 0.06);
    const g = mctx.createRadialGradient(cur.x * W, cur.y * H, 0, cur.x * W, cur.y * H, r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    mctx.fillStyle = g;
    mctx.beginPath(); mctx.arc(cur.x * W, cur.y * H, r, 0, Math.PI * 2); mctx.fill();

    // parallax: the scene drifts opposite to the cursor
    const px = (0.5 - cur.x) * 40 * DPR, py = (0.5 - cur.y) * 24 * DPR;
    ctx.clearRect(0, 0, W, H);
    drawCover(ctx, dark, W, H, px, py, 1.08);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, W, H);
    drawCover(lctx, bright, W, H, px * 1.15, py * 1.15, 1.08);
    lctx.globalCompositeOperation = 'destination-in';
    lctx.drawImage(mask, 0, 0);
    ctx.drawImage(layer, 0, 0);

    nameL.style.transform = `translate(${(cur.x - 0.5) * -30}px, ${(cur.y - 0.5) * -14}px)`;
    nameR.style.transform = `translate(${(cur.x - 0.5) * 30}px, ${(cur.y - 0.5) * -14}px)`;

    if (hero.getBoundingClientRect().bottom > 0) requestAnimationFrame(frame);
    else waitVisible();
  }
  function waitVisible() {
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { io.disconnect(); requestAnimationFrame(frame); } });
    io.observe(hero);
  }
  requestAnimationFrame(frame);
})();

/* =========================================================
   SCROLL STORY — scroll scrubs through a video / frames
   ========================================================= */
(async function story() {
  const sec = $('#story'), cv = $('#storyCanvas'), ctx = cv.getContext('2d');
  const caps = $$('.cap'), bar = $('.story-progress span');
  const DPR = Math.min(devicePixelRatio || 1, 1.5);
  let W, H;
  function resize() { W = cv.width = innerWidth * DPR; H = cv.height = innerHeight * DPR; draw(); }

  let mode = 'placeholder', frames = [], video = null;
  const F = CONFIG.story.frames;
  if (F.count > 0) {
    mode = 'frames';
    for (let i = 1; i <= F.count; i++) {
      const im = new Image();
      im.src = F.path + String(i).padStart(F.pad, '0') + F.ext;
      im.onload = () => { if (i === 1) draw(); };
      frames.push(im);
    }
  } else if (CONFIG.story.video) {
    video = document.createElement('video');
    video.muted = true; video.playsInline = true; video.preload = 'auto';
    video.src = CONFIG.story.video;
    video.addEventListener('loadeddata', () => { mode = 'video'; draw(); });
    video.addEventListener('seeked', () => paintVideo());
    video.addEventListener('error', () => { video = null; });
  }

  // procedural placeholder city (until the Seedance video exists)
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42);
  const layers = [0.35, 0.6, 1].map((depth, li) => {
    const b = []; let x = -50;
    while (x < 2400) { const w = 60 + rnd() * 120; b.push({ x, w, h: 150 + rnd() * (380 - li * 90), win: rnd() }); x += w + rnd() * 14; }
    return { depth, b };
  });
  const stars = Array.from({ length: 220 }, () => ({ x: rnd(), y: rnd(), r: rnd() * 1.6 + .3, tw: rnd() * 6 }));

  let p = 0;
  function progress() {
    const r = sec.getBoundingClientRect();
    return clamp(-r.top / (r.height - innerHeight), 0, 1);
  }
  function paintVideo() { ctx.clearRect(0, 0, W, H); drawCover(ctx, video, W, H); }
  function draw() {
    if (!W) return;
    if (mode === 'frames') {
      const im = frames[Math.round(p * (frames.length - 1))];
      if (im && im.complete && im.naturalWidth) { ctx.clearRect(0, 0, W, H); drawCover(ctx, im, W, H); }
      return;
    }
    if (mode === 'video' && video.duration) {
      const tt = p * (video.duration - 0.05);
      if (Math.abs(video.currentTime - tt) > 0.01) video.currentTime = tt; else paintVideo();
      return;
    }
    // placeholder: camera rises from a lit desk, through the city, into the stars
    const s = H / 1080;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, `rgb(${lerp(30, 2, p)},${lerp(14, 4, p)},${lerp(60, 18, p)})`);
    sky.addColorStop(1, `rgb(${lerp(255, 20, p)},${lerp(90, 20, p)},${lerp(140, 60, p)})`);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const now = performance.now() / 1000;
    stars.forEach(st => {
      ctx.globalAlpha = clamp(p * 1.6 - 0.2, 0, 1) * (0.6 + 0.4 * Math.sin(now * 2 + st.tw));
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(st.x * W, st.y * H * 0.9, st.r * s * 1.4, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    layers.forEach((L, li) => {
      const rise = p * H * 1.3 * L.depth;
      const zoom = lerp(1.8, 1, clamp(p * 1.5, 0, 1)) ;
      ctx.save();
      ctx.translate(W / 2, H);
      ctx.scale(zoom * s, zoom * s);
      ctx.translate(-1200, rise / (zoom * s));
      const shade = [70, 40, 16][li];
      L.b.forEach(b => {
        ctx.fillStyle = `rgb(${shade * .55},${shade * .3},${shade})`;
        ctx.fillRect(b.x, -b.h, b.w, b.h + 400);
        for (let wy = -b.h + 14; wy < 0; wy += 22) for (let wx = b.x + 8; wx < b.x + b.w - 10; wx += 16) {
          const k = Math.sin(wx * 12.9 + wy * 78.2 + b.win * 99) * 43758.5; const fr = k - Math.floor(k);
          if (fr < 0.45) { ctx.fillStyle = fr < .15 ? '#5ae1ff' : fr < .3 ? '#ff4fa3' : '#f0c85a'; ctx.fillRect(wx, wy, 6, 10); }
        }
      });
      ctx.restore();
    });
    // desk + monitor glow in the first third
    const d = clamp(1 - p * 3, 0, 1);
    if (d > 0) {
      ctx.globalAlpha = d;
      ctx.fillStyle = '#05060a'; ctx.fillRect(0, H * (0.72 + p), W, H);
      const g = ctx.createRadialGradient(W * .5, H * .62, 10, W * .5, H * .62, W * .35);
      g.addColorStop(0, 'rgba(90,225,255,.55)'); g.addColorStop(1, 'rgba(90,225,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0d1020'; ctx.fillRect(W * .5 - 230 * s, H * (.48 + p), 460 * s, 270 * s);
      ctx.fillStyle = '#5ae1ff'; ctx.font = `${22 * s}px JetBrains Mono, monospace`;
      ['> agent.run("log in as student")', '  read_page ✓', '  type_text #username ✓', '  click #login-btn ✓', '  finish_test: PASS'].forEach((l, i) =>
        ctx.fillText(l, W * .5 - 210 * s, H * (.48 + p) + (44 + i * 40) * s));
      ctx.globalAlpha = 1;
    }
  }
  // smoothing: the picture glides toward the scroll position instead of jumping
  let target = 0;
  function onScroll() { target = progress(); }
  function render() {
    bar.style.height = (p * 100) + '%';
    caps.forEach(c => c.classList.toggle('on', p >= +c.dataset.from && p < +c.dataset.to));
    draw();
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', resize);
  resize(); onScroll(); p = target; render();
  (function loop() {
    const d = target - p;
    if (Math.abs(d) > 0.0004) { p = reduceMotion ? target : p + d * 0.07; render(); }
    else if (mode === 'placeholder') { const r = sec.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) draw(); }
    requestAnimationFrame(loop);
  })();
})();

/* =========================================================
   TIMELINE — line draws itself, cards slide in
   ========================================================= */
(function timeline() {
  const tl = $('.timeline'), fill = $('#tlFill');
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add('in'); }), { threshold: 0.2 });
  $$('.tl-item').forEach(el => io.observe(el));
  function upd() {
    const r = tl.getBoundingClientRect();
    const p = clamp((innerHeight * 0.7 - r.top) / r.height, 0, 1);
    fill.style.height = (p * 100) + '%';
  }
  addEventListener('scroll', upd, { passive: true }); upd();
})();

/* ---------------- generic reveal ---------------- */
(function reveals() {
  const els = $$('.project, .about-grid, .skills, .more .card, h2.big, .contact-grid');
  els.forEach(el => el.classList.add('rv'));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.08 });
  els.forEach(el => io.observe(el));
})();

/* ---------------- 3D tilt on project cards ---------------- */
if (!reduceMotion) $$('.card').forEach(card => {
  card.addEventListener('mousemove', e => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-4px)`;
  });
  card.addEventListener('mouseleave', () => card.style.transform = '');
});

/* ---------------- Sam sprite walks when hovered ---------------- */
(function samWalk() {
  const img = $('.sam-sprite'); if (!img) return;
  const idle = img.src, walk = img.dataset.walk.split(',');
  walk.forEach(s => { const i = new Image(); i.src = s; });
  let timer = null, i = 0;
  img.addEventListener('mouseenter', () => { timer = setInterval(() => { img.src = walk[i++ % walk.length]; }, 110); });
  img.addEventListener('mouseleave', () => { clearInterval(timer); img.src = idle; });
})();

/* ---------------- game tabs ---------------- */
$$('.gtab').forEach(b => b.addEventListener('click', () => {
  $$('.gtab').forEach(x => x.classList.toggle('active', x === b));
  $('#pane-dodge').hidden = b.dataset.pane !== 'dodge';
  $('#pane-fx').hidden = b.dataset.pane !== 'fx';
  window.dispatchEvent(new CustomEvent('gamepane', { detail: b.dataset.pane }));
}));

/* ---------------- Beyond the code: counters, marquee, lightbox ---------------- */
(function beyond() {
  const sec = $('#beyond'); if (!sec) return;
  $$('.b-group, .b-stats, .b-gallery, .b-why', sec).forEach(el => el.classList.add('rv'));
  const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { threshold: 0.08 });
  $$('.rv', sec).forEach(el => rio.observe(el));

  const fmt = (el, v) => (el.dataset.prefix || '') + (el.dataset.sep ? v.toLocaleString('en-US') : v) + (el.dataset.suffix || '');
  const nums = $$('[data-count]', sec);
  const cio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const el = e.target, end = +el.dataset.count;
    if (reduceMotion) { el.textContent = fmt(el, end); return; }
    const t0 = performance.now(), dur = 1400;
    (function tick(t) { const p = Math.min(1, (t - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - p, 3))); el.textContent = fmt(el, v); if (p < 1) requestAnimationFrame(tick); })(t0);
  }), { threshold: 0.5 });
  nums.forEach(n => { n.textContent = fmt(n, 0); cio.observe(n); });

  const track = $('.b-track', sec); if (track) track.innerHTML += track.innerHTML;

  const lb = $('#lightbox'), lbImg = $('img', lb), lbCap = $('p', lb);
  $$('.b-gallery figure', sec).forEach(f => f.addEventListener('click', () => {
    const img = $('img', f); lbImg.src = img.src; lbImg.alt = img.alt; lbCap.textContent = $('figcaption', f).textContent; lb.hidden = false;
  }));
  const close = () => { lb.hidden = true; lbImg.src = ''; };
  lb.addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !lb.hidden) close(); });
})();
