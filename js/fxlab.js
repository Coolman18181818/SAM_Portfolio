/* =========================================================
   IMAGE FX CHALLENGE — the filters from Gourmet Bar's
   Images/img_filter.py, img_colour.py, img_transform.py
   re-implemented on raw pixels in JavaScript.
   ========================================================= */
(function () {
  const tCv = document.getElementById('fxTarget'), yCv = document.getElementById('fxYours');
  if (!tCv) return;
  const W = tCv.width, H = tCv.height;
  const tCtx = tCv.getContext('2d'), yCtx = yCv.getContext('2d');

  // Fixed order so the result never depends on click order.
  const FX = [
    { id: 'flipH', label: 'flipHorizontal()' },
    { id: 'flipV', label: 'flipVertical()' },
    { id: 'gray', label: 'convertToGrayscale()' },
    { id: 'tint', label: 'tintImage(pink)' },
    { id: 'bright', label: 'adjustBrightness(1.5)' },
    { id: 'contrast', label: 'adjustContrast(2.0)' },
    { id: 'blur', label: 'applyBlur(r=5)' },
    { id: 'sharpen', label: 'sharpenImage()' },
    { id: 'edges', label: 'findEdges()' },
    { id: 'invert', label: 'invertImage()' },
  ];

  let base = null, target = null, on = new Set(), goal = new Set(), round = 1, score = 0, solved = false;

  function conv(d, k, div = 1) {
    const out = new Uint8ClampedArray(d.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      for (let c = 0; c < 3; c++) {
        let s = 0, i = 0;
        for (let ky = -1; ky <= 1; ky++) for (let kx = -1; kx <= 1; kx++) {
          const xx = Math.min(W - 1, Math.max(0, x + kx)), yy = Math.min(H - 1, Math.max(0, y + ky));
          s += d[(yy * W + xx) * 4 + c] * k[i++];
        }
        out[(y * W + x) * 4 + c] = s / div;
      }
      out[(y * W + x) * 4 + 3] = 255;
    }
    return out;
  }
  function boxBlur(d, r) {
    let src = d;
    for (let pass = 0; pass < 2; pass++) {
      const tmp = new Uint8ClampedArray(src.length), out = new Uint8ClampedArray(src.length);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) {
        let s = 0, n = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < W) { s += src[(y * W + xx) * 4 + c]; n++; } }
        tmp[(y * W + x) * 4 + c] = s / n;
      }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) {
        let s = 0, n = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < H) { s += tmp[(yy * W + x) * 4 + c]; n++; } }
        out[(y * W + x) * 4 + c] = s / n;
      }
      src = out;
    }
    return src;
  }

  function apply(set) {
    let d = new Uint8ClampedArray(base);
    const px = f => { for (let i = 0; i < d.length; i += 4) f(i); };
    if (set.has('flipH') || set.has('flipV')) {
      const o = new Uint8ClampedArray(d.length);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const sx = set.has('flipH') ? W - 1 - x : x, sy = set.has('flipV') ? H - 1 - y : y;
        o.set(d.subarray((sy * W + sx) * 4, (sy * W + sx) * 4 + 4), (y * W + x) * 4);
      }
      d = o;
    }
    if (set.has('gray')) px(i => { const g = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = g; });
    if (set.has('tint')) px(i => { d[i] = d[i] * .6 + 255 * .4; d[i + 1] = d[i + 1] * .6 + 79 * .4; d[i + 2] = d[i + 2] * .6 + 163 * .4; });
    if (set.has('bright')) px(i => { d[i] *= 1.5; d[i + 1] *= 1.5; d[i + 2] *= 1.5; });
    if (set.has('contrast')) {
      let m = 0; px(i => m += .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]); m /= W * H;
      px(i => { for (let c = 0; c < 3; c++) d[i + c] = m + (d[i + c] - m) * 2; });
    }
    if (set.has('blur')) d = boxBlur(d, 4);
    if (set.has('sharpen')) d = conv(d, [-2, -2, -2, -2, 32, -2, -2, -2, -2], 16);
    if (set.has('edges')) d = conv(d, [-1, -1, -1, -1, 8, -1, -1, -1, -1]);
    if (set.has('invert')) px(i => { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; });
    return d;
  }
  function put(ctx, d) { ctx.putImageData(new ImageData(new Uint8ClampedArray(d), W, H), 0, 0); }

  function similarity(a, b) {
    let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    const mean = s / (W * H * 3); return Math.max(0, 100 - mean * 1.2);
  }

  function newChallenge() {
    const n = Math.min(4, 1 + Math.ceil(round / 2));
    const pool = FX.map(f => f.id).sort(() => Math.random() - .5);
    goal = new Set(pool.slice(0, n));
    target = apply(goal); put(tCtx, target);
    on.clear(); solved = false;
    document.querySelectorAll('.fxb').forEach(b => b.classList.remove('on'));
    document.getElementById('fxRound').textContent = round;
    msg(`Hint: the target uses ${n} filter${n > 1 ? 's' : ''}.`, '#8a8fa8');
    render();
  }
  function msg(t, col) { const m = document.getElementById('fxMsg'); m.textContent = t; m.style.color = col; }

  function render() {
    const mine = apply(on); put(yCtx, mine);
    const sim = similarity(mine, target);
    document.getElementById('fxMatch').textContent = sim.toFixed(0) + '%';
    if (!solved && sim > 99.5) {
      solved = true; score += 10 * round; round++;
      document.getElementById('fxScore').textContent = score;
      msg('✅ Perfect match! Press "New challenge" for a harder one.', '#3ddc84');
    }
  }

  const wrap = document.getElementById('fxButtons');
  FX.forEach(f => {
    const b = document.createElement('button'); b.className = 'fxb'; b.textContent = f.label;
    b.addEventListener('click', () => { on.has(f.id) ? on.delete(f.id) : on.add(f.id); b.classList.toggle('on'); render(); });
    wrap.appendChild(b);
  });
  document.getElementById('fxNew').addEventListener('click', () => { if (!solved) round = Math.max(1, round); newChallenge(); });

  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const cx = c.getContext('2d');
    const s = Math.max(W / img.width, H / img.height);
    cx.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
    base = cx.getImageData(0, 0, W, H).data;
    newChallenge();
  };
  img.src = window.FX_SOURCE || 'assets/shots/gourmet-menu.png';
})();
