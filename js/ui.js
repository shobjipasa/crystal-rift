// Shared UI pieces: text, 3D-lipped buttons, panels, modals, shard counter.
const TEXT_RES = Math.min(2, window.devicePixelRatio || 1);

const TOUCH = navigator.maxTouchPoints > 0;

// The canvas is ZOOM× the layout size; every scene keeps working in 480×800 coordinates.
function fitCamera(scene) { scene.cameras.main.setZoom(ZOOM).centerOn(W / 2, H / 2); }

function hex(color) { return '#' + color.toString(16).padStart(6, '0'); }
function shade(color, amt) { return Phaser.Display.Color.IntegerToColor(color).darken(amt).color; }

function label(scene, x, y, str, size, color = '#ffffff', opts = {}) {
  const plain = opts.stroke === false;
  return scene.add.text(x, y, str, {
    fontFamily: FONT, fontSize: size + 'px', fontStyle: '900', color, align: 'center', resolution: TEXT_RES,
    stroke: '#1c0b3a', strokeThickness: plain ? 0 : Math.max(3, size / 7),
  }).setOrigin(opts.ox ?? 0.5, opts.oy ?? 0.5).setShadow(0, 3, 'rgba(0,0,0,.45)', 5, !plain, true);
}

function button(scene, x, y, w, h, text, onClick, opts = {}) {
  const color = opts.color ?? 0x7a4fd6, r = Math.min(18, h / 2);
  const c = scene.add.container(x, y), g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2 + 2, -h / 2 + 8, w, h, r);
  g.fillStyle(shade(color, 22)).fillRoundedRect(-w / 2, -h / 2 + 5, w, h - 2, r);
  g.fillStyle(color).fillRoundedRect(-w / 2, -h / 2, w, h - 5, r);
  g.fillStyle(0xffffff, 0.2).fillRoundedRect(-w / 2 + 6, -h / 2 + 4, w - 12, (h - 5) * 0.42, r * 0.7);
  g.lineStyle(2, 0xffffff, 0.35).strokeRoundedRect(-w / 2, -h / 2, w, h - 5, r);
  c.label = label(scene, 0, opts.sub ? -10 : -3, text, opts.size || 26);
  c.add([g, c.label]);
  if (opts.sub) { c.sub = label(scene, 0, 15, opts.sub, 13, '#f6efff', { stroke: false }); c.add(c.sub); }
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerover', () => scene.tweens.add({ targets: c, scale: 1.04, duration: 100 }));
  c.on('pointerout', () => { c.y = y; scene.tweens.add({ targets: c, scale: 1, duration: 100 }); });
  c.on('pointerdown', () => { c.y = y + 3; });
  c.on('pointerup', () => { c.y = y; Sfx.click(); onClick(); });
  return c;
}

function drawPanel(g, w, h, accent = 0xb48cff) {
  g.fillStyle(0x000000, 0.4).fillRoundedRect(-w / 2 + 4, -h / 2 + 10, w, h, 28);
  g.fillStyle(0x1d1140, 0.96).fillRoundedRect(-w / 2, -h / 2, w, h, 28);
  g.fillStyle(0xffffff, 0.05).fillRoundedRect(-w / 2 + 10, -h / 2 + 8, w - 20, 80, 22);
  g.lineStyle(3, accent, 0.9).strokeRoundedRect(-w / 2, -h / 2, w, h, 28);
}

// A centered panel over a click-blocking backdrop.
function modal(scene, w, h, title, accent) {
  const blocker = scene.add.rectangle(W / 2, H / 2, W, H, 0x05010f, 0.72).setDepth(50).setInteractive();
  const c = scene.add.container(W / 2, H / 2).setDepth(51), g = scene.add.graphics();
  drawPanel(g, w, h, accent);
  c.add([g, label(scene, 0, -h / 2 + 42, title, 30, '#fff3c4')]);
  c.setScale(0.85).setAlpha(0);
  scene.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
  return { c, close: () => { blocker.destroy(); c.destroy(); } };
}

function shardCounter(scene, x, y, value) {
  const g = scene.add.graphics();
  g.fillStyle(0x12082a, 0.78).fillRoundedRect(x - 66, y - 19, 132, 38, 19);
  g.lineStyle(2, 0xffd24a, 0.6).strokeRoundedRect(x - 66, y - 19, 132, 38, 19);
  const text = label(scene, x + 12, y, String(value), 20, '#fff3c4');
  return { parts: [g, scene.add.image(x - 44, y, 'shard').setScale(0.7), text], text };
}
