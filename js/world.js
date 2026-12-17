// Dimensions and every piece of art, drawn procedurally (no image files).
const W = 480, H = 800, GROUND_Y = H - 96;
const CW = 86, CH = 720, TIP = 46;
const ZOOM = 2; // render at 2× the 480×800 layout so phones' high-density screens stay sharp
const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";

// Each dimension changes physics or what the button does, not just colors.
const DIMENSIONS = [
  {
    name: 'Dusk Canyon', rule: 'Tap to thrust upward', mode: 'thrust', gravity: 1500, flap: -470, drag: 0, speed: 175, deadly: 'bottom',
    sky: [[0, '#120a2e'], [0.45, '#3b1d6e'], [0.72, '#b2457f'], [0.86, '#ff9a6a'], [1, '#ffd39a']], fx: 'sun',
    ridges: [['#7a3d8f', '#4d2470', 'rgba(255,190,150,.8)'], ['#4a2468', '#2c1447', 'rgba(255,140,130,.7)'], ['#2a1340', '#170a28', 'rgba(200,110,255,.8)']],
    haze: '255,140,160', crystal: 0xc8a6ff, ground: 0xc9a0ff, ambient: 'dust', moves: ['static', 'static', 'bob'],
    music: { root: 220, wave: 'triangle', scale: [0, 3, 5, 7, 10] },
  },
  {
    name: 'Abyssal Tide', rule: 'Heavy water: slow, floaty fall', mode: 'thrust', gravity: 800, flap: -330, drag: 1.6, speed: 150, deadly: 'bottom',
    sky: [[0, '#010a1c'], [0.4, '#03304f'], [0.75, '#077080'], [1, '#2fc4b0']], fx: 'rays',
    ridges: [['#0c5a6e', '#073847', 'rgba(140,255,240,.6)'], ['#06384a', '#03222e', 'rgba(100,230,255,.5)'], ['#031c28', '#010d14', 'rgba(80,255,220,.7)']],
    haze: '60,220,220', crystal: 0x7ff5e6, ground: 0x7fd8e6, ambient: 'bubbles', moves: ['bob', 'bob', 'static', 'orbit'],
    music: { root: 196, wave: 'sine', scale: [0, 2, 3, 7, 8] },
  },
  {
    name: 'Inverted Aurora', rule: 'Gravity reversed: tap pushes DOWN', mode: 'thrust', gravity: -1400, flap: 450, drag: 0, speed: 180, deadly: 'top',
    sky: [[0, '#01030a'], [0.5, '#061a24'], [0.8, '#0d3a33'], [1, '#2a6b4a']], fx: 'aurora',
    ridges: [['#1d4a4a', '#0e2a2e', 'rgba(150,255,190,.7)'], ['#123236', '#081a1e', 'rgba(255,140,220,.6)'], ['#08181c', '#030a0c', 'rgba(140,255,200,.8)']],
    haze: '120,255,180', crystal: 0xa8ffc8, ground: 0x9ee6c0, ambient: 'aurora', moves: ['static', 'breathe', 'bob'],
    music: { root: 246.94, wave: 'sine', scale: [0, 2, 4, 7, 9] },
  },
  {
    name: 'Solar Forge', rule: 'Overclocked speed. Gaps pulse.', mode: 'thrust', gravity: 1650, flap: -500, drag: 0, speed: 235, deadly: 'bottom',
    sky: [[0, '#1a0204'], [0.4, '#5a0d0a'], [0.7, '#c2380e'], [0.88, '#ff8a2a'], [1, '#ffd27a']], fx: 'forge',
    ridges: [['#7a1e0a', '#4a0e06', 'rgba(255,200,80,.8)'], ['#4a0e06', '#2a0603', 'rgba(255,140,40,.7)'], ['#250402', '#120101', 'rgba(255,90,40,.9)']],
    haze: '255,120,40', crystal: 0xffb070, ground: 0xffa070, ambient: 'embers', moves: ['breathe', 'static', 'breathe', 'bob'],
    music: { root: 261.63, wave: 'triangle', scale: [0, 1, 5, 7, 8] },
  },
  {
    name: 'Void Garden', rule: 'Each tap FLIPS gravity', mode: 'flip', gravity: 1150, flap: 0, drag: 0, speed: 170, deadly: 'none',
    sky: [[0, '#000000'], [0.5, '#07031a'], [1, '#1c0a3a']], fx: 'nebula',
    ridges: [['#2a1a4a', '#140a2a', 'rgba(180,160,255,.6)'], ['#1a0f33', '#0b061a', 'rgba(255,150,255,.5)'], ['#0c0720', '#04020c', 'rgba(160,200,255,.8)']],
    haze: '140,100,255', crystal: 0xeee6ff, ground: 0xb0a0ff, ambient: 'stars', moves: ['orbit', 'static', 'bob', 'orbit'],
    music: { root: 174.61, wave: 'sine', scale: [0, 2, 6, 7, 11] },
  },
];

function canvasTex(scene, key, w, h, draw) {
  const t = scene.textures.createCanvas(key, w, h);
  draw(t.context, w, h);
  t.refresh();
}

function drawSky(c, d) {
  let g = c.createLinearGradient(0, 0, 0, H);
  d.sky.forEach(([o, col]) => g.addColorStop(o, col));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const stars = (n, maxY, a = 1) => {
    for (let i = 0; i < n; i++) {
      const y = Math.random() * maxY, sz = Math.random() < 0.1 ? 2.2 : 1.4;
      c.fillStyle = `rgba(255,245,255,${Math.min(1, a * (1 - y / maxY) * Math.random())})`;
      c.fillRect(Math.random() * W, y, sz, sz);
    }
  };
  const glow = (x, y, r, inner, outer = 'rgba(0,0,0,0)') => {
    const gr = c.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, inner); gr.addColorStop(1, outer);
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
  };
  const disc = (x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };

  if (d.fx === 'sun') {
    stars(110, H * 0.55);
    glow(W * 0.68, H * 0.64, 190, 'rgba(255,236,190,.95)', 'rgba(255,170,140,0)');
    disc(W * 0.68, H * 0.64, 44, '#fff4d8');
  } else if (d.fx === 'rays') {
    glow(W * 0.4, -40, 420, 'rgba(160,255,255,.4)');
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const x = Math.random() * W - 40, w = 20 + Math.random() * 40;
      const gr = c.createLinearGradient(0, 0, 0, H * 0.85);
      gr.addColorStop(0, 'rgba(170,255,250,.16)'); gr.addColorStop(1, 'rgba(170,255,250,0)');
      c.fillStyle = gr; c.beginPath();
      c.moveTo(x, 0); c.lineTo(x + w, 0); c.lineTo(x + w * 2.5 + 60, H * 0.85); c.lineTo(x + 40, H * 0.85); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(180,255,240,${Math.random() * 0.4})`; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  } else if (d.fx === 'aurora') {
    stars(160, H * 0.7);
    c.globalCompositeOperation = 'lighter';
    [['120,255,170', 150, 0], ['255,120,220', 230, 2], ['120,200,255', 300, 4]].forEach(([rgb, base, k]) => {
      for (let x = 0; x < W; x += 3) {
        const y = base + 50 * Math.sin(x / 80 + k) + 22 * Math.sin(x / 27 + k * 2), len = 90 + 50 * Math.sin(x / 40 + k);
        const gr = c.createLinearGradient(0, y, 0, y + len);
        gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.3, `rgba(${rgb},.22)`); gr.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = gr; c.fillRect(x, y, 3, len);
      }
    });
    c.globalCompositeOperation = 'source-over';
  } else if (d.fx === 'forge') {
    const sx = W * 0.5, sy = H * 0.62, r = 120;
    glow(sx, sy, 300, 'rgba(255,190,90,.8)', 'rgba(255,80,20,0)');
    g = c.createLinearGradient(0, sy - r, 0, sy + r);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ffb347'); g.addColorStop(1, '#ff4a1a');
    disc(sx, sy, r, g);
    c.fillStyle = 'rgba(150,35,12,.9)';
    for (let k = 0; k < 7; k++) c.fillRect(sx - r, sy + 10 + k * 16, r * 2, 3 + k * 1.3);
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(255,${150 + Math.random() * 100},60,${Math.random() * 0.6})`; c.fillRect(Math.random() * W, Math.random() * H * 0.6, 2, 2); }
  } else if (d.fx === 'nebula') {
    stars(260, H, 1.4);
    c.globalCompositeOperation = 'lighter';
    const cols = ['120,60,255', '255,60,200', '60,160,255'];
    for (let i = 0; i < 7; i++) glow(Math.random() * W, Math.random() * H * 0.7, 120 + Math.random() * 140, `rgba(${cols[i % 3]},.2)`);
    c.globalCompositeOperation = 'source-over';
    const px = W * 0.74, py = H * 0.26, pr = 50;
    const ring = (front) => {
      c.save(); c.translate(px, py); c.rotate(-0.35);
      const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : Math.PI * 2;
      c.strokeStyle = 'rgba(220,200,255,.75)'; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 0, pr * 1.9, pr * 0.45, 0, a0, a1); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, pr * 2.15, pr * 0.55, 0, a0, a1); c.stroke();
      c.restore();
    };
    ring(false);
    g = c.createRadialGradient(px - 18, py - 18, 6, px, py, pr);
    g.addColorStop(0, '#ffd6f5'); g.addColorStop(0.5, '#b05ae0'); g.addColorStop(1, '#2a0a4a');
    disc(px, py, pr, g);
    ring(true);
  }
}

// Tileable ridges: integer harmonics over the texture width.
function ridge(s, key, h, base, amp, seed, top, bot, rim) {
  canvasTex(s, key, W, h, (c) => {
    const pts = [];
    for (let x = 0; x <= W; x += 4) {
      const t = (x / W) * Math.PI * 2;
      pts.push([x, base - amp * (0.55 * Math.sin(t * 2 + seed) + 0.3 * Math.sin(t * 3 + seed * 2) + 0.15 * Math.sin(t * 6 + seed * 3))]);
    }
    c.beginPath(); c.moveTo(0, h); pts.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(W, h); c.closePath();
    const g = c.createLinearGradient(0, base - amp, 0, h);
    g.addColorStop(0, top); g.addColorStop(1, bot);
    c.fillStyle = g; c.fill();
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = rim; c.lineWidth = 2.5; c.stroke();
  });
}

function orbTexture(s, skin) {
  canvasTex(s, 'orb_' + skin.id, 112, 112, (c) => {
    const cx = 56, cy = 62, r = 44;
    c.strokeStyle = '#3a2a5a'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx - 8, cy - r + 6); c.quadraticCurveTo(cx - 16, cy - r - 6, cx - 4, cy - r - 10); c.stroke();
    c.fillStyle = skin.eye; c.beginPath(); c.arc(cx - 4, cy - r - 10, 5, 0, Math.PI * 2); c.fill();
    let g = c.createRadialGradient(cx - 16, cy - 18, 4, cx, cy, r);
    skin.body.forEach((col, i) => g.addColorStop([0, 0.2, 0.65, 1][i], col));
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.save(); c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip();
    g = c.createRadialGradient(cx - 10, cy + 52, 10, cx - 10, cy + 52, 52);
    g.addColorStop(0, skin.rim || 'rgba(120,240,255,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(0, 0, 112, 112);
    c.restore();
    c.strokeStyle = 'rgba(40,10,30,.35)'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(cx, cy + 8, r - 1, 12, 0, 0, Math.PI); c.stroke();
    c.fillStyle = '#1a1030'; c.beginPath(); c.ellipse(cx + 17, cy - 6, 20, 15, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = skin.eye; c.beginPath(); c.ellipse(cx + 22, cy - 6, 6, 8, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + 24, cy - 9, 2.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(cx - 18, cy - 22, 10, 5, -0.6, 0, Math.PI * 2); c.fill();
  });
}

function makeTextures(s) {
  if (s.textures.exists('crystal')) return;

  DIMENSIONS.forEach((d, i) => {
    canvasTex(s, 'sky' + i, W, H, (c) => drawSky(c, d));
    d.ridges.forEach(([top, bot, rim], j) => ridge(s, `ridge${j}_${i}`, [320, 240, 180][j], [140, 110, 80][j], [90, 70, 50][j], [1.3, 4.1, 2.7][j] + i * 1.7, top, bot, rim));
    canvasTex(s, 'haze' + i, W, 260, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 260);
      g.addColorStop(0, `rgba(${d.haze},0)`); g.addColorStop(1, `rgba(${d.haze},.35)`);
      c.fillStyle = g; c.fillRect(0, 0, W, 260);
    });
  });
  SKINS.forEach((k) => orbTexture(s, k));

  // Neutral greys: tinted per dimension.
  canvasTex(s, 'ground', 96, H - GROUND_Y, (c, w, h) => {
    c.fillStyle = '#2a2633'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#35303f';
    for (let x = -48; x < w; x += 48) { c.beginPath(); c.moveTo(x, 20); c.lineTo(x + 24, 20); c.lineTo(x + 54, h); c.lineTo(x + 30, h); c.fill(); }
    const g = c.createLinearGradient(0, 0, 0, 20);
    g.addColorStop(0, '#a8a0b8'); g.addColorStop(1, '#45404f');
    c.fillStyle = g; c.fillRect(0, 0, w, 20);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, 3);
  });

  // Hexagonal crystal spire with a faceted point at the top; tinted per dimension.
  canvasTex(s, 'crystal', CW, CH, (c) => {
    const ax = CW / 2;
    const faces = [[0, 22, '#ffffff', '#cfcfe0', '#ffffff'], [22, 62, '#d6d6ea', '#7c7c98', '#eeeeff'], [62, CW, '#7a7a98', '#34344a', '#a6a6c4']];
    faces.forEach(([x0, x1, a, b, tip]) => {
      const g = c.createLinearGradient(0, TIP, 0, CH);
      g.addColorStop(0, a); g.addColorStop(1, b);
      c.fillStyle = g; c.fillRect(x0, TIP, x1 - x0, CH - TIP);
      c.fillStyle = tip; c.beginPath(); c.moveTo(x0, TIP); c.lineTo(x1, TIP); c.lineTo(ax, 0); c.fill();
    });
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(22, TIP, 2, CH - TIP); c.fillRect(1, TIP, 2, CH - TIP);
    const g = c.createLinearGradient(0, TIP, 0, TIP + 260);
    g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(38, TIP + 6, 6, 260);
    c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 1.5;
    for (let y = TIP + 90; y < CH; y += 110) { c.beginPath(); c.moveTo(24, y); c.lineTo(60, y + 26); c.stroke(); }
  });

  canvasTex(s, 'moon', 40, 40, (c) => {
    const g = c.createRadialGradient(14, 13, 2, 20, 20, 19);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#c8c8dc'); g.addColorStop(1, '#4a4a66');
    const pts = [...Array(6)].map((_, i) => [20 + Math.cos(i * Math.PI / 3 + 0.3) * 18, 20 + Math.sin(i * Math.PI / 3 + 0.3) * 18]);
    c.fillStyle = g; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.2;
    pts.forEach(([x, y]) => { c.beginPath(); c.moveTo(20, 20); c.lineTo(x, y); c.stroke(); });
  });

  canvasTex(s, 'shard', 28, 36, (c) => {
    const T = [14, 0], Rt = [28, 13], B = [14, 36], L = [0, 13], C = [14, 13];
    const tri = (a, b, d, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.fill(); };
    tri(T, L, C, '#fff7d0'); tri(T, Rt, C, '#ffd24a'); tri(L, B, C, '#e0961a'); tri(Rt, B, C, '#a85e0c');
  });

  const bubble = (c) => {
    const g = c.createRadialGradient(24, 22, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.7, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,.5)');
    c.fillStyle = g; c.beginPath(); c.arc(32, 32, 29, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(22, 18, 8, 4, -0.6, 0, Math.PI * 2); c.fill();
  };
  canvasTex(s, 'pu_bubble', 64, 64, bubble);
  canvasTex(s, 'pu_shield', 64, 64, (c) => {
    bubble(c);
    c.fillStyle = '#6fc8ff'; c.strokeStyle = '#ffffff'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(32, 16); c.lineTo(45, 21); c.lineTo(44, 34); c.quadraticCurveTo(41, 44, 32, 49);
    c.quadraticCurveTo(23, 44, 20, 34); c.lineTo(19, 21); c.closePath(); c.fill(); c.stroke();
  });
  canvasTex(s, 'pu_magnet', 64, 64, (c) => {
    bubble(c);
    c.lineWidth = 9; c.strokeStyle = '#ff4f6a';
    c.beginPath(); c.moveTo(22, 18); c.lineTo(22, 32); c.arc(32, 32, 10, Math.PI, 0, true); c.lineTo(42, 18); c.stroke();
    c.fillStyle = '#ffffff'; c.fillRect(17.5, 15, 9, 7); c.fillRect(37.5, 15, 9, 7);
  });
  canvasTex(s, 'pu_chrono', 64, 64, (c) => {
    bubble(c);
    c.strokeStyle = '#7dffb0'; c.lineWidth = 4; c.beginPath(); c.arc(32, 34, 13, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.moveTo(32, 34); c.lineTo(32, 25); c.moveTo(32, 34); c.lineTo(39, 38); c.stroke();
    c.fillStyle = '#7dffb0'; c.fillRect(28, 15, 8, 4);
  });

  canvasTex(s, 'portal', 220, 220, (c) => {
    const cx = 110, cy = 110;
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, 100);
    g.addColorStop(0, 'rgba(10,0,20,.95)'); g.addColorStop(0.6, 'rgba(80,60,120,.55)'); g.addColorStop(1, 'rgba(255,255,255,.1)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 100, 0, Math.PI * 2); c.fill();
    c.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      c.beginPath();
      for (let t = 0; t <= 1; t += 0.02) { const a = k * Math.PI / 3 + t * 3.4, rr = 14 + t * 84; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.stroke();
    }
    c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.beginPath(); c.arc(cx, cy, 98, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, 106, 0, Math.PI * 2); c.stroke();
  });

  canvasTex(s, 'beam', 64, 8, (c) => {
    const g = c.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 8);
  });

  canvasTex(s, 'hazard', 96, 44, (c) => {
    c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(0, 0, 96, 12);
    const g = c.createLinearGradient(0, 0, 0, 40);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,.1)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 10);
    for (let k = 0; k < 8; k++) { c.lineTo(k * 12 + 6, 38); c.lineTo((k + 1) * 12, 10); }
    c.lineTo(96, 0); c.closePath(); c.fill();
  });

  canvasTex(s, 'chip', 14, 14, (c) => {
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(7, 0); c.lineTo(14, 10); c.lineTo(2, 14); c.closePath(); c.fill();
    c.fillStyle = 'rgba(120,120,150,.6)'; c.beginPath(); c.moveTo(7, 0); c.lineTo(2, 14); c.lineTo(7, 9); c.fill();
  });

  const radial = (key, size, inner, outer) => canvasTex(s, key, size, size, (c) => {
    const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, inner); g.addColorStop(1, outer);
    c.fillStyle = g; c.fillRect(0, 0, size, size);
  });
  radial('spark', 32, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  radial('shadow', 64, 'rgba(10,0,20,.55)', 'rgba(10,0,20,0)');

  canvasTex(s, 'vignette', W, H, (c) => {
    const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
    g.addColorStop(0, 'rgba(10,0,25,0)'); g.addColorStop(1, 'rgba(10,0,25,.6)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  });
}

function ambientConfig(type) {
  const base = { x: { min: 0, max: W }, y: { min: 0, max: GROUND_Y }, blendMode: 'ADD', lifespan: 6000, frequency: 220 };
  switch (type) {
    case 'bubbles': return { ...base, y: { min: GROUND_Y - 20, max: GROUND_Y }, speedY: { min: -80, max: -25 }, speedX: { min: -50, max: -20 }, scale: { min: 0.08, max: 0.25 }, alpha: { start: 0.6, end: 0 }, tint: 0xaefcff, lifespan: 9000, frequency: 140 };
    case 'embers': return { ...base, y: { min: GROUND_Y - 10, max: GROUND_Y }, speedY: { min: -120, max: -40 }, speedX: { min: -100, max: -30 }, scale: { start: 0.22, end: 0 }, alpha: { start: 1, end: 0 }, tint: [0xffb347, 0xff5a1a], lifespan: 4500, frequency: 80 };
    case 'stars': return { ...base, speedX: { min: -40, max: -8 }, scale: { min: 0.04, max: 0.14 }, alpha: { start: 0.9, end: 0 }, tint: 0xe6e0ff, lifespan: 8000, frequency: 110 };
    case 'aurora': return { ...base, speedX: { min: -40, max: -10 }, speedY: { min: -6, max: 10 }, scale: { min: 0.05, max: 0.16 }, alpha: { start: 0.6, end: 0 }, tint: [0x8affc0, 0xff8ae0], frequency: 180 };
    default: return { ...base, speedX: { min: -45, max: -10 }, speedY: { min: -8, max: 8 }, scale: { min: 0.05, max: 0.18 }, alpha: { start: 0.55, end: 0 }, tint: 0xffd6f0 };
  }
}

// Sky, three parallax ridges, haze and ambient particles for one dimension.
function buildBackdrop(scene, i) {
  const fade = [scene.add.image(0, 0, 'sky' + i).setOrigin(0).setDepth(0)];
  const layers = [0.1, 0.25, 0.5].map((f, j) => {
    const key = `ridge${j}_${i}`, h = scene.textures.get(key).getSourceImage().height;
    if (j === 2) fade.push(scene.add.image(0, GROUND_Y - 300, 'haze' + i).setOrigin(0).setDepth(1.15));
    const ts = scene.add.tileSprite(0, GROUND_Y - h + 12, W, h, key).setOrigin(0).setDepth(1 + j * 0.1);
    fade.push(ts);
    return [ts, f];
  });
  const ambient = scene.add.particles(0, 0, 'spark', ambientConfig(DIMENSIONS[i].ambient)).setDepth(4);
  return { fade, layers, ambient };
}
