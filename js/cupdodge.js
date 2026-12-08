/* =========================================================
   CUP DODGE — browser port of my mini-game from Gourmet Bar
   (original: Python Arcade, Objects/Ipad.py → class CupDodge)
   Same rules, timings and difficulty curve as the original.
   ========================================================= */
(function () {
  const cv = document.getElementById('dodgeCanvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;

  const FOOD_TIME = 45, MAX_LIVES = 4, CUP_H = 50, CUP_R = 13, SPEED = 240, INVULN = 1.4, HUD = 36;
  const RED = '#eb374b', CYAN = '#5ae1ff', GOLD = '#f0c85a', WHITE = '#f0f0fa';

  const img = {};
  ['Cup', 'Bomb', 'Fork', 'Knife'].forEach(n => { img[n] = new Image(); img[n].src = `assets/game/${n}.png`; });

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const segDist = (px, py, ax, ay, bx, by) => {
    const abx = bx - ax, aby = by - ay;
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / Math.max(1e-6, abx * abx + aby * aby), 0, 1);
    return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
  };

  const keys = new Set();
  let state = 'title', clock = 0, best = +localStorage.getItem('cupdodge-best') || 0;
  let S; // round state
  const stars = Array.from({ length: 40 }, () => [Math.random() * W, Math.random() * H, Math.random() * 6.28]);
  let pointer = null; // drag control (touch / mouse)

  const bestEl = document.getElementById('bestTime');
  if (best) bestEl.textContent = best.toFixed(1) + 's';

  function reset() {
    S = {
      px: W / 2, py: H / 2 + 20, vx: 0, vy: 0, lives: MAX_LIVES, elapsed: 0, invuln: 0, shake: 0, flash: 0,
      lasers: [], bombs: [], cut: [], picks: [], parts: [], floats: [],
      nL: 1.5, nB: 3, nC: 5, nH: 12,
    };
  }
  reset();
  function start() { reset(); state = 'play'; cv.focus(); }

  // ---------- input ----------
  const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'Enter', 'KeyR'];
  function inView() { const r = cv.getBoundingClientRect(); return r.top < innerHeight * 0.8 && r.bottom > innerHeight * 0.2 && cv.offsetParent; }
  addEventListener('keydown', e => {
    if (!inView() && document.activeElement !== cv) return;
    if (!GAME_KEYS.includes(e.code)) return;
    if (state === 'play' || document.activeElement === cv) e.preventDefault();
    keys.add(e.code);
    if ((state === 'title' || state === 'lose' || state === 'win') && ['Space', 'Enter', 'KeyR'].includes(e.code)) { e.preventDefault(); start(); }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  function toGame(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
  cv.addEventListener('pointerdown', e => {
    if (state !== 'play') { start(); return; }
    pointer = toGame(e); cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => { if (pointer) pointer = toGame(e); });
  cv.addEventListener('pointerup', () => pointer = null);

  // ---------- spawning (same maths as the Python version) ----------
  function spawnLaser(d) {
    const warn = 0.95 - 0.35 * d, count = d > 0.45 && Math.random() < 0.5 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      if (Math.random() < 0.5) {
        let y = Math.random() < 0.6 ? S.py + rand(-60, 60) : rand(HUD + 20, H - 15);
        S.lasers.push({ dir: 'h', pos: clamp(y, HUD + 15, H - 15), t: 0, warn, fire: 0.4 });
      } else {
        let x = Math.random() < 0.6 ? S.px + rand(-70, 70) : rand(20, W - 20);
        S.lasers.push({ dir: 'v', pos: clamp(x, 15, W - 15), t: 0, warn, fire: 0.4 });
      }
    }
  }
  function spawnBomb(d) {
    let x, y;
    if (Math.random() < 0.6) { x = S.px + rand(-80, 80); y = S.py + rand(-60, 60); }
    else { x = rand(0, W); y = rand(HUD + 30, H); }
    S.bombs.push({ x: clamp(x, 25, W - 25), y: clamp(y, HUD + 45, H - 25), t: 0, fuse: 1.6 - 0.5 * d, r: 58 + 12 * d, boomed: false });
  }
  function spawnCut(d) {
    const left = Math.random() < 0.5, x = left ? -30 : W + 30, y = rand(HUD + 40, H - 15);
    const sp = rand(170, 230) + 120 * d, ang = Math.atan2(S.py + rand(-40, 40) - y, (S.px - x) || 1);
    const kind = Math.random() < 0.5 ? 'knife' : 'fork';
    S.cut.push({ kind, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, ang, spin: kind === 'knife' ? 0 : (Math.random() < .5 ? -1 : 1) * rand(5, 9) });
  }
  function burst(x, y, n, cols, sp) {
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(sp * .3, sp); S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(.4, .8), t: 0, c: cols[i % cols.length], r: rand(2, 4.5) }); }
  }
  function hurt() {
    S.lives--; S.invuln = INVULN; S.shake = 0.3; S.flash = 0.35;
    burst(S.px, S.py, 18, [CYAN, '#b4f0ff', WHITE], 200);
    if (S.lives <= 0) { state = 'lose'; saveBest(); }
  }
  function saveBest() {
    if (S.elapsed > best) { best = S.elapsed; localStorage.setItem('cupdodge-best', best); bestEl.textContent = best.toFixed(1) + 's'; }
  }

  // ---------- update ----------
  function update(dt) {
    clock += dt;
    S.parts.forEach(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96; });
    S.parts = S.parts.filter(p => p.t < p.life);
    S.floats.forEach(f => f.t += dt); S.floats = S.floats.filter(f => f.t < 1);
    if (state !== 'play') return;

    S.elapsed += dt;
    if (S.elapsed >= FOOD_TIME) { state = 'win'; saveBest(); burst(W / 2, H / 2, 60, [GOLD, CYAN, '#ff4fa3', WHITE], 320); return; }
    const d = Math.min(1, S.elapsed / FOOD_TIME);

    let ix = (keys.has('ArrowRight') || keys.has('KeyD')) - (keys.has('ArrowLeft') || keys.has('KeyA'));
    let iy = (keys.has('ArrowDown') || keys.has('KeyS')) - (keys.has('ArrowUp') || keys.has('KeyW'));
    if (pointer) { const dx = pointer.x - S.px, dy = pointer.y - S.py, m = Math.hypot(dx, dy); if (m > 6) { ix = dx / m; iy = dy / m; } }
    const n = Math.hypot(ix, iy) || 1, k = Math.min(1, dt * 12);
    S.vx += (ix / n * SPEED - S.vx) * k; S.vy += (iy / n * SPEED - S.vy) * k;
    const hw = 18, hh = CUP_H / 2 * .9;
    S.px = clamp(S.px + S.vx * dt, hw, W - hw);
    S.py = clamp(S.py + S.vy * dt, HUD + hh, H - hh);

    S.nL -= dt; S.nB -= dt; S.nC -= dt; S.nH -= dt;
    if (S.nL <= 0) { spawnLaser(d); S.nL = rand(2.4, 3) - 1.3 * d; }
    if (S.nB <= 0) { spawnBomb(d); S.nB = rand(2.8, 3.6) - 1.5 * d; }
    if (S.nC <= 0) { spawnCut(d); S.nC = rand(1.4, 2) - 1 * d; }
    if (S.nH <= 0) { if (S.lives < MAX_LIVES) S.picks.push({ x: rand(40, W - 40), y: rand(HUD + 40, H - 30), t: 0 }); S.nH = rand(11, 15); }

    let hit = false;
    for (const L of S.lasers) {
      L.t += dt;
      if (L.t >= L.warn && L.t < L.warn + L.fire) {
        if (L.dir === 'h' && Math.abs(S.py - L.pos) < CUP_R + 5) hit = true;
        if (L.dir === 'v' && Math.abs(S.px - L.pos) < CUP_R + 5) hit = true;
      }
    }
    S.lasers = S.lasers.filter(L => L.t < L.warn + L.fire + .25);
    for (const B of S.bombs) {
      B.t += dt;
      if (B.t >= B.fuse && !B.boomed) { B.boomed = true; S.shake = Math.max(S.shake, .2); burst(B.x, B.y, 26, ['#ffc850', '#ff7828', '#fff0c8'], 260); }
      if (B.t >= B.fuse && B.t < B.fuse + .18 && Math.hypot(S.px - B.x, S.py - B.y) < B.r + CUP_R * .6) hit = true;
    }
    S.bombs = S.bombs.filter(B => B.t < B.fuse + .45);
    for (const C of S.cut) {
      C.x += C.vx * dt; C.y += C.vy * dt; C.ang += C.spin * dt;
      const dx = Math.cos(C.ang) * 17, dy = Math.sin(C.ang) * 17;
      if (segDist(S.px, S.py, C.x - dx, C.y - dy, C.x + dx, C.y + dy) < CUP_R) hit = true;
    }
    S.cut = S.cut.filter(C => C.x > -80 && C.x < W + 80 && C.y > -80 && C.y < H + 80);
    for (const P of S.picks) {
      P.t += dt;
      if (Math.hypot(S.px - P.x, S.py - P.y) < 26) {
        P.t = 99; if (S.lives < MAX_LIVES) S.lives++;
        S.floats.push({ x: P.x, y: P.y, t: 0 }); burst(P.x, P.y, 14, [RED, '#ffc8d2'], 150);
      }
    }
    S.picks = S.picks.filter(P => P.t < 7);
    S.invuln = Math.max(0, S.invuln - dt); S.shake = Math.max(0, S.shake - dt); S.flash = Math.max(0, S.flash - dt);
    if (hit && S.invuln <= 0) hurt();
  }

  // ---------- drawing ----------
  function heart(cx, cy, size, filled, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const t = 2 * Math.PI * i / 40;
      const x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      ctx.lineTo(cx + x * size / 16, cy - y * size / 16);
    }
    if (filled) { ctx.fillStyle = RED; ctx.fill(); ctx.fillStyle = '#ffc8d2'; ctx.beginPath(); ctx.arc(cx - size * .45, cy - size * .35, size * .18, 0, 7); ctx.fill(); }
    else { ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.restore();
  }
  function text(s, x, y, size, col, bold = true, align = 'center') {
    ctx.font = `${bold ? '700 ' : ''}${size}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
  }
  function drawSprite(im, x, y, h, ang = 0, byWidth = false) {
    if (!im.complete || !im.naturalWidth) return;
    const s = byWidth ? h / im.naturalWidth : h / im.naturalHeight;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.drawImage(im, -im.naturalWidth * s / 2, -im.naturalHeight * s / 2, im.naturalWidth * s, im.naturalHeight * s);
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (S.shake > 0) ctx.translate(rand(-6, 6) * S.shake / .3, rand(-6, 6) * S.shake / .3);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0e1226'); g.addColorStop(1, '#1c102c');
    ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);
    stars.forEach(([x, y, p]) => { ctx.globalAlpha = .3 + .3 * Math.sin(clock * 2 + p); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 2, 2); });
    ctx.globalAlpha = 1;

    if (state === 'title') {
      drawSprite(img.Cup, W / 2, H / 2 + Math.sin(clock * 3) * 6, 70);
      text('CUP DODGE', W / 2, H / 2 - 110, 46, CYAN);
      text('Dodge lasers, bombs & flying cutlery', W / 2, H / 2 - 66, 16, WHITE, false);
      text('Move: arrow keys / WASD · or drag', W / 2, H / 2 + 70, 14, '#b4bedc', false);
      text('Click or press SPACE to start', W / 2, H / 2 + 100, 17, GOLD);
      ctx.restore(); return;
    }

    // lasers
    for (const L of S.lasers) {
      const firing = L.t >= L.warn;
      ctx.save();
      if (!firing) {
        ctx.globalAlpha = .45 + .45 * Math.sin(L.t * 30);
        ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.setLineDash([12, 10]);
      } else {
        const k = 1 - Math.max(0, L.t - L.warn - L.fire) / .25;
        ctx.globalAlpha = Math.max(0, k); ctx.strokeStyle = '#ff6478'; ctx.lineWidth = 16; ctx.shadowColor = RED; ctx.shadowBlur = 25;
      }
      ctx.beginPath();
      if (L.dir === 'h') { ctx.moveTo(0, L.pos); ctx.lineTo(W, L.pos); } else { ctx.moveTo(L.pos, HUD); ctx.lineTo(L.pos, H); }
      ctx.stroke();
      if (firing) { ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.shadowBlur = 0; ctx.stroke(); }
      ctx.restore();
    }
    // bombs
    for (const B of S.bombs) {
      if (!B.boomed) {
        const k = B.t / B.fuse;
        ctx.save(); ctx.globalAlpha = .15 + .25 * k; ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(B.x, B.y, B.r, 0, 7); ctx.fill();
        ctx.globalAlpha = .8; ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(B.x, B.y, B.r * k, 0, 7); ctx.stroke(); ctx.restore();
        drawSprite(img.Bomb, B.x, B.y + Math.sin(B.t * 40) * k * 2, 36);
      } else {
        const k = (B.t - B.fuse) / .45;
        ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ffc850'; ctx.beginPath(); ctx.arc(B.x, B.y, B.r * (0.6 + k * .5), 0, 7); ctx.fill(); ctx.restore();
      }
    }
    // cutlery
    for (const C of S.cut) {
      if (C.kind === 'knife') drawSprite(img.Knife, C.x, C.y, 42, C.ang, true);
      else drawSprite(img.Fork, C.x, C.y, 42, C.ang + Math.PI / 2);
    }
    // hearts to pick up
    for (const P of S.picks) heart(P.x, P.y + Math.sin(P.t * 4) * 4, 12, true, P.t > 5.5 ? (Math.sin(P.t * 20) > 0 ? 1 : .3) : 1);
    // cup
    if (!(S.invuln > 0 && Math.sin(S.invuln * 30) > 0)) drawSprite(img.Cup, S.px, S.py, CUP_H, S.vx / SPEED * .2);
    // particles
    for (const p of S.parts) { ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (const f of S.floats) text('+1', f.x, f.y - f.t * 40, 18, RED);
    ctx.restore();

    // HUD
    ctx.fillStyle = 'rgba(5,6,14,.7)'; ctx.fillRect(0, 0, W, HUD);
    for (let i = 0; i < MAX_LIVES; i++) heart(22 + i * 26, HUD / 2, 9, i < S.lives);
    const left = Math.max(0, FOOD_TIME - S.elapsed);
    text(`🍝 food arrives in ${left.toFixed(1)}s`, W / 2, HUD / 2, 14, WHITE);
    ctx.fillStyle = '#23263a'; ctx.fillRect(W - 170, HUD / 2 - 4, 150, 8);
    ctx.fillStyle = CYAN; ctx.fillRect(W - 170, HUD / 2 - 4, 150 * Math.min(1, S.elapsed / FOOD_TIME), 8);
    if (S.flash > 0) { ctx.fillStyle = `rgba(235,55,75,${S.flash})`; ctx.fillRect(0, 0, W, H); }

    if (state === 'lose' || state === 'win') {
      ctx.fillStyle = 'rgba(5,6,14,.75)'; ctx.fillRect(0, 0, W, H);
      if (state === 'lose') {
        text('GAME OVER', W / 2, H / 2 - 40, 42, RED);
        text(`You lasted ${S.elapsed.toFixed(1)} seconds. The food isn't here yet!`, W / 2, H / 2 + 6, 16, WHITE, false);
      } else {
        text('YOU SURVIVED! 🍝', W / 2, H / 2 - 40, 42, GOLD);
        text('The food has arrived. Sam is very happy.', W / 2, H / 2 + 6, 16, WHITE, false);
      }
      text('Click or press SPACE to play again', W / 2, H / 2 + 50, 16, CYAN);
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const visible = cv.offsetParent && (() => { const r = cv.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })();
    if (visible) { update(dt); draw(); }
    else if (state === 'play') { /* pause automatically when scrolled away */ }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
