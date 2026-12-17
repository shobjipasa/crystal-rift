// A run: physics, dimension rifts, living obstacles, shards, power-ups, overdrive, daily ghost.
// Everything that shapes the course is spawned by world distance from a seeded RNG,
// so the Daily Rift is identical on every attempt and the ghost lines up with it.
const SPACING = 255, R = 19, ORB_X = 140, GHOST_STEP = 6, GATE_X = W + 180;
const POWERUPS = { shield: 'SHIELD', magnet: 'MAGNET', chrono: 'CHRONO' };

function circleHitsRect(cx, cy, r, x, y, w, h) {
  const nx = Math.max(x, Math.min(cx, x + w)), ny = Math.max(y, Math.min(cy, y + h));
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
}
console.assert(circleHitsRect(0, 0, 10, 5, -5, 10, 10) && !circleHitsRect(0, 0, 10, 20, 20, 5, 5), 'circleHitsRect');

class PlayScene extends Phaser.Scene {
  constructor() { super('play'); }

  init(data) { this.daily = !!(data && data.daily); }

  create() {
    makeTextures(this);
    fitCamera(this);
    Sfx.init(this);
    const s = Save.data, up = s.upgrades;
    this.skin = SKINS.find((k) => k.id === s.skin) || SKINS[0];
    this.rng = seededRng(this.daily ? 'rift-' + dayKey() : `${Date.now()}-${Math.random()}`);
    Object.assign(this, {
      state: 'ready', dimSeq: 0, dimIndex: 0, dim: DIMENSIONS[0], gravSign: 1, speedMul: 1,
      score: 0, runShards: 0, grazes: 0, smashes: 0, overdrives: 0, powerups: 0, combo: 0, comboTimer: 0,
      dist: 0, nextSpawn: 120, gateCount: 0, gatesToRift: 5, lastCenter: 360,
      vy: 0, od: 0, odTime: 0, grace: 0, magnetTime: 0, chronoTime: 0, deathSlow: 0, botCd: 0.8,
      shield: up.aegis > 0, fluxMul: 1 + 0.3 * up.flux, pickR: 26 + 14 * up.magnet, odCharge: [0.2, 0.25, 0.31, 0.38][up.capacitor],
      gates: [], items: [], portals: [], toastQueue: [], toastBusy: false, runMissions: [],
      ghostRec: [], ghostData: this.daily ? s.daily.ghost : null, ghostDone: false, canRestart: false,
      newBest: false, newDailyBest: false, paused: false,
    });

    this.backdrop = buildBackdrop(this, 0);
    this.ground = this.add.tileSprite(0, GROUND_Y, W, H - GROUND_Y, 'ground').setOrigin(0).setTint(this.dim.ground).setDepth(7);
    this.hazard = this.add.tileSprite(0, 0, W, 44, 'hazard').setOrigin(0).setTint(0xff5f8f).setBlendMode('ADD').setAlpha(0).setDepth(7);
    this.orbShadow = this.add.image(ORB_X, GROUND_Y + 6, 'shadow').setDepth(8);

    const trail = this.skin.trail;
    this.trail = this.add.particles(0, 0, 'spark', {
      speed: { min: 30, max: 110 }, angle: { min: 160, max: 200 }, scale: { start: 0.55, end: 0 }, alpha: { start: 0.9, end: 0 },
      lifespan: 420, frequency: 35, blendMode: 'ADD', tint: trail,
    }).setDepth(9);
    this.odTrail = this.add.particles(0, 0, 'spark', {
      speed: { min: 80, max: 240 }, angle: { min: 165, max: 195 }, scale: { start: 1.3, end: 0 }, alpha: { start: 1, end: 0 },
      lifespan: 380, frequency: 14, blendMode: 'ADD', tint: [0xffffff, ...trail], emitting: false,
    }).setDepth(9);
    this.aura = this.add.image(ORB_X, 0, 'spark').setBlendMode('ADD').setTint(trail[0]).setScale(3.3).setAlpha(0).setDepth(9);

    if (this.ghostData && this.ghostData.length > 1) {
      this.ghost = this.add.image(ORB_X, this.ghostData[0], 'orb_' + this.skin.id).setOrigin(0.5, 62 / 112).setScale(0.5).setTint(0x9fe8ff).setAlpha(0.35).setDepth(9);
      this.ghostTag = label(this, ORB_X, this.ghostData[0] - 32, 'GHOST', 12, '#bff6ff').setAlpha(0.75).setDepth(9);
    }

    this.orb = this.add.image(ORB_X, 360, 'orb_' + this.skin.id).setOrigin(0.5, 62 / 112).setScale(0.5).setDepth(10);
    this.trail.startFollow(this.orb, -16, 4);
    this.odTrail.startFollow(this.orb, -12, 0);
    this.shieldFx = this.add.image(ORB_X, 360, 'pu_bubble').setTint(0x8fd8ff).setAlpha(this.shield ? 0.75 : 0).setDepth(11);

    this.burst = this.add.particles(0, 0, 'spark', {
      speed: { min: 80, max: 280 }, scale: { start: 0.7, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: 650,
      blendMode: 'ADD', emitting: false, tint: [0xffffff, 0xd6b8ff, 0xffc36b],
    }).setDepth(12);
    this.sparkle = this.add.particles(0, 0, 'spark', {
      speed: { min: 40, max: 160 }, scale: { start: 0.45, end: 0 }, alpha: { start: 1, end: 0 }, lifespan: 420,
      blendMode: 'ADD', emitting: false, tint: [0xffe9a0, 0xffd24a, 0xffffff],
    }).setDepth(12);
    this.chips = this.add.particles(0, 0, 'chip', {
      speed: { min: 120, max: 420 }, angle: { min: 0, max: 360 }, rotate: { min: 0, max: 360 }, scale: { start: 1.3, end: 0.3 },
      alpha: { start: 1, end: 0 }, lifespan: 900, gravityY: 900, emitting: false,
    }).setDepth(12);

    this.add.image(0, 0, 'vignette').setOrigin(0).setDepth(15);
    this.chronoFx = this.add.rectangle(W / 2, H / 2, W, H, 0x3fa8ff).setBlendMode('ADD').setAlpha(0).setDepth(14);
    this.buildHud();

    const tap = label(this, W / 2, 480, TOUCH ? 'TAP TO LAUNCH' : 'TAP · CLICK · SPACE', 24).setDepth(21);
    this.tweens.add({ targets: tap, alpha: 0.35, duration: 650, yoyo: true, repeat: -1 });
    const subText = this.daily ? (this.ghost ? 'DAILY RIFT · race your ghost' : "DAILY RIFT · set today's ghost") : `BEST ${s.best}`;
    this.readyItems = [
      this.showBanner(null, true), tap, label(this, W / 2, 518, subText, 17, '#ffd24a').setDepth(21),
      button(this, W - 58, 34, 92, 38, '‹ HUB', () => this.scene.start('hub'), { size: 15, color: 0x3a2570 }).setDepth(22),
    ];

    const press = () => this.press();
    // On the results screen only the buttons act, so frantic taps at the crash can't skip your rewards.
    this.input.on('pointerdown', (p, over) => { if (!over.length && this.state !== 'over') press(); });
    this.input.keyboard.on('keydown-SPACE', press);
    this.input.keyboard.on('keydown-UP', press);
    this.input.keyboard.on('keydown-P', () => this.togglePause());
    this.input.keyboard.on('keydown-ESC', () => (this.state === 'play' ? this.togglePause() : this.scene.start('hub')));
    // Phones background the page for calls, notifications and screen locks: pause instead of dying.
    const autoPause = () => { if (this.state === 'play' && !this.paused) this.togglePause(); };
    this.game.events.on('hidden', autoPause);
    this.game.events.on('blur', autoPause);
    this.events.once('shutdown', () => { this.game.events.off('hidden', autoPause); this.game.events.off('blur', autoPause); });
    this.time.addEvent({ delay: 320, loop: true, callback: () => Sfx.beat(this.dim) });
  }

  buildHud() {
    this.hud = this.add.container(0, 0).setDepth(20);
    this.hudG = this.add.graphics();
    this.scoreText = label(this, W / 2, 82, '0', 64).setAlpha(0);
    this.shardText = label(this, 50, 34, '0', 22, '#fff3c4', { ox: 0 });
    this.puIcons = {};
    Object.keys(POWERUPS).forEach((k) => { this.puIcons[k] = this.add.image(0, 0, 'pu_' + k).setScale(0.55).setVisible(false); });
    this.odLabel = label(this, 24, H - 60, 'OVERDRIVE', 12, '#e9dcff', { ox: 0 }).setAlpha(0);
    this.pauseBtn = this.add.container(W - 34, 34).setVisible(false);
    const pg = this.add.graphics();
    pg.fillStyle(0x12082a, 0.7).fillCircle(0, 0, 20).lineStyle(2, 0xffffff, 0.5).strokeCircle(0, 0, 20);
    pg.fillStyle(0xffffff, 0.9).fillRect(-7, -8, 5, 16).fillRect(2, -8, 5, 16);
    this.pauseBtn.add(pg).setSize(52, 52).setInteractive({ useHandCursor: true });
    this.pauseBtn.on('pointerdown', () => this.togglePause());
    this.hud.add([this.hudG, this.scoreText, this.add.image(30, 34, 'shard').setScale(0.75), this.shardText, this.odLabel, this.pauseBtn, ...Object.values(this.puIcons)]);
  }

  togglePause() {
    if (this.state !== 'play') return;
    this.paused = !this.paused;
    this.pauseBtn.setVisible(!this.paused);
    if (!this.paused) { this.pauseUi.destroy(); this.act(); return; }
    Save.persist();
    this.pauseUi = this.add.container(0, 0).setDepth(45);
    this.pauseUi.add([
      this.add.rectangle(W / 2, H / 2, W, H, 0x05010f, 0.65),
      label(this, W / 2, 300, 'PAUSED', 50, '#fff3c4'),
      label(this, W / 2, 358, TOUCH ? 'Tap anywhere to continue' : 'Tap, click or Space to continue', 18, '#e9dcff'),
      button(this, W / 2, 470, 200, 58, 'HUB', () => this.scene.start('hub'), { color: 0x5b3bb0, size: 22 }),
    ]);
  }

  showBanner(extra, keep) {
    const dim = this.dim, c = this.add.container(W / 2, 220).setDepth(21);
    c.add([
      label(this, 0, -48, `DIMENSION ${ROMAN[this.dimSeq] || this.dimSeq + 1}`, 18, hex(dim.crystal)),
      label(this, 0, -8, dim.name.toUpperCase(), 38),
      label(this, 0, 34, dim.rule, 18, '#f3eaff'),
    ]);
    if (extra) c.add(label(this, 0, 68, extra, 16, '#ffd24a'));
    c.setAlpha(0).setScale(0.8);
    this.tweens.add({ targets: c, alpha: 1, scale: 1, duration: 320, ease: 'Back.easeOut' });
    if (!keep) this.tweens.add({ targets: c, alpha: 0, y: 190, delay: 2600, duration: 400, onComplete: () => c.destroy() });
    return c;
  }

  press() {
    if (this.paused) this.togglePause();
    else if (this.state === 'ready') this.launch();
    else if (this.state === 'play') this.act();
    else if (this.state === 'over' && this.canRestart) this.retry();
  }

  launch() {
    this.state = 'play';
    this.pauseBtn.setVisible(true);
    this.readyItems.forEach((o) => {
      o.disableInteractive();
      this.tweens.killTweensOf(o);
      this.tweens.add({ targets: o, alpha: 0, y: o.y - 30, duration: 220, onComplete: () => o.destroy() });
    });
    this.tweens.add({ targets: [this.scoreText, this.odLabel], alpha: 1, duration: 200 });
    this.queueToasts(Save.track('runs', 1));
    if (this.daily) { Save.data.daily.attempts++; this.queueToasts(Save.track('daily', 1)); }
    Save.persist();
    this.act();
  }

  act() {
    if (this.dim.mode === 'flip') {
      this.gravSign *= -1;
      this.vy = this.vy * 0.25 + 90 * this.gravSign;
      this.orb.setFlipY(this.gravSign < 0);
      Sfx.flip();
    } else {
      this.vy = this.dim.flap;
      Sfx.flap();
    }
    this.trail.explode(12, this.orb.x - 14, this.orb.y + 6);
    this.orb.setScale(0.6, 0.42);
    this.tweens.add({ targets: this.orb, scaleX: 0.5, scaleY: 0.5, duration: 260, ease: 'Back.easeOut' });
  }

  retry() { this.scene.restart({ daily: this.daily }); }

  update(time, delta) {
    if (this.paused) { if (AUTO) this.press(); return; }
    const real = Math.min(delta / 1000, 1 / 30);
    this.deathSlow = Math.max(0, this.deathSlow - real);
    this.chronoTime = Math.max(0, this.chronoTime - real);
    this.magnetTime = Math.max(0, this.magnetTime - real);
    this.comboTimer -= real;
    if (this.comboTimer <= 0) this.combo = 0;
    const dt = real * (this.deathSlow > 0 ? 0.3 : this.chronoTime > 0 ? 0.55 : 1);
    const dim = this.dim;
    const speed = this.state === 'play' ? dim.speed * this.speedMul * (this.odTime > 0 ? 1.45 : 1) : this.state === 'ready' ? dim.speed * 0.4 : 0;
    this.backdrop.layers.forEach(([ts, f]) => { ts.tilePositionX += speed * f * dt; });
    this.ground.tilePositionX += speed * dt;
    this.hazard.tilePositionX += speed * dt;

    if (this.state === 'ready') {
      this.orb.y = 360 + Math.sin(time / 320) * 14;
      this.orb.rotation = Math.sin(time / 520) * 0.12;
    } else {
      this.stepOrb(dt);
    }
    if (this.state === 'play') {
      this.grace = Math.max(0, this.grace - dt);
      if (this.odTime > 0) { this.odTime -= dt; if (this.odTime <= 0) this.endOverdrive(); }
      const dx = speed * dt;
      this.dist += dx;
      while (this.dist >= this.nextSpawn) this.spawnNext();
      this.moveWorld(dx, dt, time);
      if (this.daily) while (this.ghostRec.length * GHOST_STEP <= this.dist) this.ghostRec.push(Math.round(this.orb.y));
    }
    this.updateGhost();
    this.updateVisuals(time);
    this.drawHud(time);
    if (AUTO) this.bot(real);
  }

  stepOrb(dt) {
    const dim = this.dim, orb = this.orb;
    const g = dim.mode === 'flip' ? dim.gravity * this.gravSign : dim.gravity;
    this.vy += g * dt;
    if (dim.drag) this.vy -= this.vy * dim.drag * dt;
    orb.y += this.vy * dt;
    const top = dim.deadly === 'top' ? R + 30 : R, bottom = GROUND_Y - R;
    if (orb.y < top || orb.y > bottom) {
      const side = orb.y < top ? 'top' : 'bottom';
      orb.y = side === 'top' ? top : bottom;
      if (this.state === 'play' && dim.deadly === side) this.edgeHit(side);
      else this.vy = 0;
    }
    const down = g >= 0, over = this.state === 'over';
    const target = Phaser.Math.Clamp(this.vy / 650, over ? -1.6 : down ? -0.45 : -1.2, over ? 1.6 : down ? 1.2 : 0.45);
    orb.rotation += (target - orb.rotation) * Math.min(1, dt * 10);
  }

  edgeHit(side) {
    const bounce = side === 'bottom' ? -420 : 420;
    if (this.odTime > 0 || this.grace > 0 || GOD) { this.vy = bounce; return; }
    if (this.shield) { this.breakShield(); this.vy = bounce; return; }
    this.die();
  }

  // ---------- spawning (distance-driven, seeded) ----------

  spawnNext() {
    if (this.gatesToRift <= 0) {
      this.spawnPortal();
      this.gatesToRift = 8;
      this.nextSpawn += SPACING * 2.4; // the next gate spawns after the warp, in the new dimension
      return;
    }
    this.gatesToRift--;
    this.spawnGate();
    this.nextSpawn += SPACING;
  }

  spawnGate() {
    const rng = this.rng, n = this.gateCount++, dim = this.dim;
    const move = n < 3 ? 'static' : rng.pick(dim.moves);
    let gap = Math.max(176, 250 - n * 3);
    if (move === 'orbit') gap += 80; else if (move === 'breathe') gap += 30;
    const sway = move === 'bob' ? 55 : 0;
    const lo = (dim.deadly === 'top' ? 150 : 110) + gap / 2 + sway, hi = GROUND_Y - 100 - gap / 2 - sway;
    const center = Phaser.Math.Clamp(this.lastCenter + rng.between(-190, 190), lo, Math.max(lo, hi));
    const x = GATE_X, tint = dim.crystal;
    const glow = () => this.add.image(x, 0, 'spark').setBlendMode('ADD').setTint(tint).setScale(2.6).setDepth(6);
    const g = {
      x, center, gap, move, tint, phase: rng.frac() * Math.PI * 2, scored: false, smashed: false, minClear: 999,
      top: this.add.image(x, 0, 'crystal').setOrigin(0.5, 1).setFlipY(true).setTint(tint).setDepth(5),
      bot: this.add.image(x, 0, 'crystal').setOrigin(0.5, 0).setTint(tint).setDepth(5),
      gTop: glow(), gBot: glow(),
      moon: move === 'orbit' ? this.add.image(x, 0, 'moon').setTint(tint).setDepth(6) : null,
      shadow: this.add.image(x + 12, GROUND_Y + 8, 'shadow').setScale(2, 0.45).setDepth(8),
    };
    this.layoutGate(g);
    this.gates.push(g);

    const roll = rng.frac();
    if (roll < 0.5) this.addShard(x, 0, g, 'center');
    else if (roll < 0.8) [-32, 0, 32].forEach((dy) => this.addShard(x, dy, g, 'center'));
    else this.addShard(x, 0, g, rng.frac() < 0.5 ? 'tipTop' : 'tipBot'); // daredevil shard hugging a tip

    const mid = (this.lastCenter + center) / 2, bx = x - SPACING / 2, extra = rng.frac();
    if (n >= 3 && extra < 0.13) this.addPickup(bx, mid, rng.pick(Object.keys(POWERUPS)));
    else if (n >= 1 && extra < 0.45) [-1, 0, 1].forEach((i) => this.addShard(bx + i * 34, mid + i * (center - this.lastCenter) * 0.12, null));
    this.lastCenter = center;
  }

  spawnPortal() {
    let next = this.dimSeq + 1;
    if (next >= DIMENSIONS.length) do { next = this.rng.between(0, DIMENSIONS.length - 1); } while (next === this.dimIndex);
    const tint = DIMENSIONS[next].crystal, x = GATE_X, cy = GROUND_Y / 2;
    const beam = this.add.image(x, cy, 'beam').setDisplaySize(110, GROUND_Y).setBlendMode('ADD').setTint(tint).setAlpha(0.55).setDepth(6);
    const ring = this.add.image(x, cy, 'portal').setTint(tint).setDepth(6);
    const ring2 = this.add.image(x, cy, 'portal').setBlendMode('ADD').setScale(0.7).setAlpha(0.8).setDepth(6);
    const tag = label(this, x, cy - 135, 'RIFT', 24).setDepth(6);
    this.tweens.add({ targets: ring, angle: 360, duration: 3000, repeat: -1 });
    this.tweens.add({ targets: ring2, angle: -360, duration: 1900, repeat: -1 });
    this.portals.push({ x, next, parts: [beam, ring, ring2, tag], passed: false });
  }

  addShard(x, y, gate, mode) {
    const img = this.add.image(x, y, 'shard').setScale(0.8).setDepth(6);
    this.items.push({ kind: 'shard', img, x, baseY: y, gate, mode, phase: Math.random() * 6 });
  }

  addPickup(x, y, kind) {
    const img = this.add.image(x, y, 'pu_' + kind).setScale(0.75).setDepth(6);
    this.items.push({ kind, img, x, baseY: y, gate: null, phase: Math.random() * 6 });
  }

  layoutGate(g) {
    const d = this.dist;
    let cy = g.center, gap = g.gap;
    if (g.move === 'bob') cy += 55 * Math.sin(d / 85 + g.phase);
    if (g.move === 'breathe') gap += 36 * Math.sin(d / 60 + g.phase);
    g.cy = cy; g.topY = cy - gap / 2; g.botY = cy + gap / 2;
    g.top.setPosition(g.x, g.topY); g.bot.setPosition(g.x, g.botY);
    const a = 0.35 + 0.2 * Math.sin(d / 40 + g.phase);
    g.gTop.setPosition(g.x, g.topY).setAlpha(a); g.gBot.setPosition(g.x, g.botY).setAlpha(a);
    if (g.moon) {
      const ang = d / 55 + g.phase;
      g.moon.setPosition(g.x + Math.cos(ang) * 70, cy + Math.sin(ang) * 70).setRotation(ang * 2);
    }
  }

  // ---------- world update ----------

  moveWorld(dx, dt, time) {
    const orb = this.orb;
    for (const g of this.gates) {
      g.x -= dx;
      g.shadow.x = g.x + 12;
      if (!g.smashed) {
        this.layoutGate(g);
        if (this.gateHit(g)) { this.onGateHit(g); if (this.state !== 'play') return; }
      }
      if (!g.scored && g.x < orb.x) this.passGate(g);
    }

    for (const it of this.items) {
      if (!it.pulled && this.magnetTime > 0 && it.kind === 'shard' && Phaser.Math.Distance.Between(it.img.x, it.img.y, orb.x, orb.y) < 240) it.pulled = true;
      if (it.pulled) {
        const k = Math.min(1, dt * 12);
        it.img.x += (orb.x - it.img.x) * k; it.img.y += (orb.y - it.img.y) * k;
      } else {
        it.x -= dx;
        const g = it.gate;
        const y = !g ? it.baseY + Math.sin(this.dist / 50 + it.phase) * 5
          : it.mode === 'tipTop' ? g.topY + 24 : it.mode === 'tipBot' ? g.botY - 24 : g.cy + it.baseY;
        it.img.setPosition(it.x, y);
      }
      if (it.kind === 'shard') it.img.scaleX = 0.8 * Math.max(0.15, Math.abs(Math.cos(time / 260 + it.phase)));
      else it.img.setRotation(Math.sin(time / 300 + it.phase) * 0.2);
      if (Phaser.Math.Distance.Between(it.img.x, it.img.y, orb.x, orb.y) < this.pickR + (it.kind === 'shard' ? 0 : 8)) { this.collect(it); it.dead = true; }
      else if (it.img.x < -40) it.dead = true;
    }
    this.items = this.items.filter((it) => (it.dead ? (it.img.destroy(), false) : true));

    for (const p of this.portals) {
      p.x -= dx;
      p.parts.forEach((o) => { o.x = p.x; });
      if (!p.passed && p.x < orb.x) { p.passed = true; this.warp(p.next); }
    }
    this.portals = this.portals.filter((p) => {
      if (p.x > -160) return true;
      this.tweens.killTweensOf(p.parts);
      p.parts.forEach((o) => o.destroy());
      return false;
    });

    this.gates = this.gates.filter((g) => {
      if (g.x > -CW - 80) return true;
      [g.top, g.bot, g.gTop, g.gBot, g.moon, g.shadow].forEach((o) => o && o.destroy());
      return false;
    });
  }

  gateHit(g) {
    const { x: cx, y: cy } = this.orb, half = CW / 2 - 6, tipHalf = CW * 0.2;
    let hit = false;
    if (Math.abs(g.x - cx) < CW / 2 + R) {
      if (Math.abs(g.x - cx) < CW / 2) g.minClear = Math.min(g.minClear, cy - R - g.topY, g.botY - cy - R);
      hit = circleHitsRect(cx, cy, R, g.x - half, -1000, half * 2, 1000 + g.topY - TIP) ||
        circleHitsRect(cx, cy, R, g.x - tipHalf, g.topY - TIP, tipHalf * 2, TIP - 6) ||
        circleHitsRect(cx, cy, R, g.x - half, g.botY + TIP, half * 2, 1000) ||
        circleHitsRect(cx, cy, R, g.x - tipHalf, g.botY + 6, tipHalf * 2, TIP - 6);
    }
    if (!hit && g.moon) {
      const dd = Phaser.Math.Distance.Between(cx, cy, g.moon.x, g.moon.y);
      g.minClear = Math.min(g.minClear, dd - R - 15);
      hit = dd < R + 13;
    }
    return hit;
  }

  onGateHit(g) {
    if (this.odTime > 0) return this.smash(g, true);
    if (this.grace > 0 || GOD) return;
    if (this.shield) { this.breakShield(); return this.smash(g, false); }
    this.die();
  }

  passGate(g) {
    g.scored = true;
    this.score++;
    this.scoreText.setText(String(this.score)).setScale(1.35);
    this.tweens.add({ targets: this.scoreText, scale: 1, duration: 260, ease: 'Back.easeOut' });
    Sfx.gate();
    this.queueToasts(Save.track('gates', 1));
    this.queueToasts(Save.track('runScore', this.score, true));
    if (!g.smashed && g.minClear < 14) this.graze();
  }

  graze() {
    this.grazes++;
    this.od = Math.min(1, this.od + this.odCharge);
    this.addShards(1);
    this.floatText(ORB_X + 40, this.orb.y - 34, 'GRAZE!', '#bff6ff');
    this.sparkle.explode(10, this.orb.x, this.orb.y);
    Sfx.graze();
    this.queueToasts(Save.track('grazes', 1));
    this.checkOverdrive();
  }

  collect(it) {
    if (it.kind === 'shard') {
      this.combo++; this.comboTimer = 1.2;
      this.addShards(1);
      this.sparkle.explode(6, it.img.x, it.img.y);
      Sfx.shard(this.combo);
      this.od = Math.min(1, this.od + 0.03);
      this.checkOverdrive();
      return;
    }
    this.powerups++;
    Sfx.power();
    this.burst.explode(14, it.img.x, it.img.y);
    this.floatText(it.img.x, it.img.y - 30, POWERUPS[it.kind] + '!', '#bff6ff');
    if (it.kind === 'shield') { this.shield = true; this.shieldFx.setAlpha(0.75); }
    if (it.kind === 'magnet') this.magnetTime = 6 * this.fluxMul;
    if (it.kind === 'chrono') this.chronoTime = 5 * this.fluxMul;
    this.queueToasts(Save.track('powerups', 1));
  }

  addShards(n) {
    const s = Save.data;
    this.runShards += n; s.shards += n; s.stats.shards += n;
    this.shardText.setText(String(this.runShards)).setScale(1.25);
    this.tweens.add({ targets: this.shardText, scale: 1, duration: 200 });
    this.queueToasts(Save.track('shards', n));
  }

  checkOverdrive() { if (this.od >= 1 && this.odTime <= 0) this.startOverdrive(); }

  startOverdrive() {
    this.odTime = 4 * this.fluxMul; this.od = 0; this.overdrives++;
    this.odTrail.start();
    this.aura.setAlpha(0.6);
    this.cameras.main.flash(150, 255, 255, 255);
    this.tweens.add({ targets: this.cameras.main, zoom: ZOOM * 1.05, duration: 200, yoyo: true });
    this.floatText(W / 2, 260, 'OVERDRIVE!', '#ffd24a', 42);
    Sfx.overdrive();
    this.queueToasts(Save.track('overdrives', 1));
  }

  endOverdrive() {
    this.odTime = 0;
    this.odTrail.stop();
    this.aura.setAlpha(0);
    this.grace = 1.2;
  }

  smash(g, bonus) {
    g.smashed = true;
    this.chips.particleTint = g.tint;
    this.chips.explode(22, g.x, g.topY - 30);
    this.chips.explode(22, g.x, g.botY + 30);
    [g.top, g.bot, g.gTop, g.gBot, g.moon].forEach((o) => o && o.destroy());
    g.top = g.bot = g.gTop = g.gBot = g.moon = null;
    this.cameras.main.shake(140, 0.008);
    Sfx.smash();
    if (bonus) { this.smashes++; this.addShards(2); this.floatText(g.x, g.cy, 'SMASH +2', '#ffd24a'); }
  }

  breakShield() {
    this.shield = false; this.grace = 1.2;
    this.shieldFx.setAlpha(0);
    this.burst.explode(20, this.orb.x, this.orb.y);
    this.cameras.main.shake(150, 0.01);
    this.floatText(ORB_X + 40, this.orb.y - 34, 'SHIELD BROKEN', '#8fd8ff');
    Sfx.shieldBreak();
  }

  warp(next) {
    const s = Save.data, old = this.backdrop;
    this.dimSeq++;
    this.dimIndex = next; this.dim = DIMENSIONS[next];
    this.speedMul = 1 + 0.05 * this.dimSeq;
    this.gravSign = 1;
    this.orb.setFlipY(this.dim.gravity < 0);
    this.vy *= 0.2;
    this.grace = Math.max(this.grace, 1);

    this.backdrop = buildBackdrop(this, next);
    this.backdrop.fade.forEach((o) => o.setAlpha(0));
    this.tweens.add({ targets: this.backdrop.fade, alpha: 1, duration: 700 });
    this.tweens.add({ targets: old.fade, alpha: 0, duration: 700, onComplete: () => old.fade.forEach((o) => o.destroy()) });
    old.ambient.stop();
    this.time.delayedCall(9000, () => old.ambient.destroy());
    this.ground.setTint(this.dim.ground);
    this.tweens.add({ targets: this.hazard, alpha: this.dim.deadly === 'top' ? 1 : 0, duration: 500 });

    this.cameras.main.flash(400, 255, 255, 255);
    this.tweens.add({ targets: this.cameras.main, zoom: ZOOM * 1.1, duration: 180, yoyo: true, ease: 'Quad.easeOut' });
    this.burst.explode(40, ORB_X, this.orb.y);
    Sfx.rift();

    let extra = null;
    if (!s.discovered.includes(next)) {
      s.discovered.push(next);
      extra = 'NEW DIMENSION DISCOVERED  +30 ◆';
      this.addShards(30);
    }
    this.showBanner(extra, false);
    this.queueToasts(Save.track('dimension', this.dimSeq + 1, true));
  }

  updateGhost() {
    if (!this.ghost || this.ghostDone) return;
    const data = this.ghostData, f = this.dist / GHOST_STEP, i = Math.floor(f);
    if (i >= data.length - 1) {
      this.ghostDone = true;
      this.burst.explode(16, ORB_X, this.ghost.y);
      this.tweens.add({ targets: [this.ghost, this.ghostTag], alpha: 0, duration: 400 });
      if (this.state === 'play') { this.floatText(W / 2, 300, 'GHOST BEATEN!', '#bff6ff', 34); Sfx.level(); }
      return;
    }
    const y = data[i] + (data[i + 1] - data[i]) * (f - i);
    this.ghost.y = y; this.ghostTag.y = y - 32;
  }

  updateVisuals(time) {
    const orb = this.orb, h = Phaser.Math.Clamp((GROUND_Y - orb.y) / GROUND_Y, 0, 1);
    this.orbShadow.setScale(1.3 - h * 0.8, (1.3 - h * 0.8) * 0.3).setAlpha(1 - h * 0.7);
    this.shieldFx.setPosition(orb.x, orb.y).setScale(0.95 + Math.sin(time / 200) * 0.04);
    this.aura.setPosition(orb.x, orb.y);
    if (this.odTime > 0) this.aura.setAlpha(0.5 + 0.2 * Math.sin(time / 60)).setScale(3.2 + Math.sin(time / 90) * 0.3);
    orb.setAlpha(this.state === 'play' && this.grace > 0 && this.odTime <= 0 && Math.sin(time / 40) < 0 ? 0.4 : 1);
    if (this.skin.prism) orb.setTint(Phaser.Display.Color.HSVToRGB((time / 3000) % 1, 0.55, 1).color);
    this.chronoFx.setAlpha(this.chronoTime > 0 ? 0.08 : 0);
  }

  drawHud(time) {
    const g = this.hudG;
    g.clear();
    if (this.state === 'ready') return;
    const bw = 190, bx = 24, by = H - 44;
    const frac = this.odTime > 0 ? this.odTime / (4 * this.fluxMul) : this.od;
    const col = this.odTime > 0 ? (Math.sin(time / 50) > 0 ? 0xffffff : this.skin.trail[0]) : this.od >= 0.999 ? 0xffffff : this.skin.trail[0];
    g.fillStyle(0x0b0418, 0.75).fillRoundedRect(bx - 4, by - 4, bw + 8, 18, 9);
    if (frac > 0) g.fillStyle(col, 1).fillRoundedRect(bx, by, Math.max(10, bw * frac), 10, 5);
    let px = W - 36;
    const timers = { shield: this.shield ? 1 : 0, magnet: this.magnetTime / (6 * this.fluxMul), chrono: this.chronoTime / (5 * this.fluxMul) };
    for (const [k, f] of Object.entries(timers)) {
      const icon = this.puIcons[k];
      icon.setVisible(f > 0);
      if (f <= 0) continue;
      icon.setPosition(px, H - 40);
      g.lineStyle(4, 0xffffff, 0.9).beginPath();
      g.arc(px, H - 40, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f);
      g.strokePath();
      px -= 52;
    }
  }

  floatText(x, y, str, color, size = 22) {
    const t = label(this, x, y, str, size, color).setDepth(22);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 900, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
  }

  queueToasts(list) {
    if (!list.length) return;
    this.runMissions.push(...list);
    this.toastQueue.push(...list);
    if (!this.toastBusy) this.nextToast();
  }

  nextToast() {
    const t = this.toastQueue.shift();
    this.toastBusy = !!t;
    if (!t) return;
    const c = this.add.container(W / 2, -40).setDepth(40), g = this.add.graphics();
    g.fillStyle(0x0f3a2a, 0.94).fillRoundedRect(-175, -24, 350, 48, 24);
    g.lineStyle(2, 0x6dffb0, 0.9).strokeRoundedRect(-175, -24, 350, 48, 24);
    c.add([g, label(this, -155, 0, '✓ ' + t.text, 16, '#d8ffe9', { ox: 0 }), label(this, 158, 0, `+${t.reward} ◆`, 17, '#ffd24a', { ox: 1 })]);
    Sfx.power();
    this.tweens.add({
      targets: c, y: 150, duration: 350, ease: 'Back.easeOut',
      onComplete: () => this.tweens.add({ targets: c, y: -40, alpha: 0, delay: 1500, duration: 300, onComplete: () => { c.destroy(); this.nextToast(); } }),
    });
  }

  // ---------- end of run ----------

  die() {
    if (this.state !== 'play') return;
    this.state = 'over';
    this.pauseBtn.setVisible(false);
    this.deathSlow = 0.5;
    const down = (this.dim.mode === 'flip' ? this.gravSign : Math.sign(this.dim.gravity)) >= 0;
    this.vy = down ? Math.min(this.vy, -240) : Math.max(this.vy, 240);
    this.trail.stop(); this.odTrail.stop(); this.aura.setAlpha(0);
    this.burst.explode(30, this.orb.x, this.orb.y);
    this.cameras.main.shake(320, 0.016);
    this.cameras.main.flash(160, 255, 200, 230);
    Sfx.crash();

    const s = Save.data;
    s.stats.runs++; s.stats.gates += this.score;
    this.newBest = this.score > s.best;
    if (this.newBest) s.best = this.score;
    if (this.daily && (this.score > s.daily.best || !s.daily.ghost)) {
      this.newDailyBest = this.score > s.daily.best;
      s.daily.best = Math.max(s.daily.best, this.score);
      s.daily.ghost = this.ghostRec;
    }
    this.xpGain = this.score * 10 + this.runShards * 2 + this.grazes * 4 + this.smashes * 3 + this.dimSeq * 30;
    this.xpBefore = { xp: s.xp, level: s.level };
    this.levelUps = Save.addXp(this.xpGain);
    Save.persist();
    this.time.delayedCall(1100, () => this.showResults());
  }

  nextUnlockHint() {
    const s = Save.data, skin = SKINS.find((k) => !s.skins.includes(k.id));
    if (!skin) return 'Every skin unlocked. Legend.';
    if (s.level < skin.level) return `${skin.name} skin unlocks at pilot LV ${skin.level}`;
    return s.shards >= skin.price ? `You can afford ${skin.name}! Visit the Hangar` : `${skin.price - s.shards} ◆ more for the ${skin.name} skin`;
  }

  showResults() {
    const s = Save.data, w = 400, h = 560, top = -h / 2;
    this.tweens.add({ targets: [this.scoreText, this.odLabel], alpha: 0, duration: 200 });
    const c = this.add.container(W / 2, H / 2 - 10).setDepth(30), g = this.add.graphics();
    drawPanel(g, w, h);
    const best = this.daily ? s.daily.best : s.best;
    c.add([g,
      label(this, 0, top + 40, this.daily ? 'DAILY RIFT' : 'SIGNAL LOST', 30, '#ff8fb8'),
      label(this, -90, top + 92, 'SCORE', 16, '#c9b6ff'), label(this, -90, top + 130, String(this.score), 46),
      label(this, 90, top + 92, this.daily ? "TODAY'S BEST" : 'BEST', 16, '#c9b6ff'), label(this, 90, top + 130, String(best), 46, '#ffc96b'),
    ]);
    if (this.newBest || this.newDailyBest) {
      const badge = label(this, 0, top + 176, '★ NEW BEST ★', 20, '#fff3c4');
      this.tweens.add({ targets: badge, scale: 1.15, duration: 450, yoyo: true, repeat: -1 });
      c.add(badge);
    }
    c.add(label(this, 0, top + 214, `+${this.runShards} ◆    ${this.grazes} grazes    reached ${ROMAN[this.dimSeq] || this.dimSeq + 1}`, 17, '#fff3c4'));

    // XP bar fills from where it was (or from zero after a level-up).
    const bx = -150, by = top + 258, bw = 300, xg = this.add.graphics();
    const from = this.levelUps.length ? 0 : this.xpBefore.xp / xpNeed(s.level), to = s.xp / xpNeed(s.level);
    const drawXp = (f) => { xg.clear().fillStyle(0x000000, 0.45).fillRoundedRect(bx, by, bw, 14, 7).fillStyle(0xffd24a).fillRoundedRect(bx, by, Math.max(14, bw * f), 14, 7); };
    drawXp(from);
    this.tweens.addCounter({ from, to, duration: 900, delay: 300, ease: 'Cubic.easeOut', onUpdate: (tw) => drawXp(tw.getValue()) });
    c.add([xg, label(this, bx, by - 16, `PILOT LV ${s.level}`, 14, '#ffffff', { ox: 0 }), label(this, bx + bw, by - 16, `+${this.xpGain} XP`, 14, '#ffd24a', { ox: 1 })]);

    let y = top + 310;
    if (this.levelUps.length) {
      const lu = this.levelUps[this.levelUps.length - 1], reward = this.levelUps.reduce((a, u) => a + u.reward, 0);
      const t = label(this, 0, y, `LEVEL UP!  LV ${lu.level}   +${reward} ◆`, 22, '#ffd24a');
      this.tweens.add({ targets: t, scale: 1.1, duration: 400, yoyo: true, repeat: -1 });
      c.add(t); y += 40;
      this.time.delayedCall(500, () => { Sfx.level(); this.burst.explode(40, W / 2, H / 2 - 10 + top + 310); });
    }
    const done = this.runMissions.slice(0, 3);
    if (done.length) {
      c.add(label(this, 0, y, 'MISSIONS COMPLETED', 14, '#6dffb0')); y += 26;
      done.forEach((m) => { c.add(label(this, 0, y, `✓ ${m.text}  +${m.reward} ◆`, 15, '#d8ffe9', { stroke: false })); y += 24; });
    } else {
      const left = s.missions.list.filter((m) => !m.done);
      if (left.length) { c.add(label(this, 0, y, `Next mission: ${MISSIONS[left[0].type].text(left[0].goal)} (${left[0].progress}/${left[0].goal})`, 14, '#cdbdf5', { stroke: false })); y += 26; }
    }
    c.add(label(this, 0, top + h - 116, this.nextUnlockHint(), 15, '#ffb36b', { stroke: false }));
    c.add(button(this, -62, top + h - 58, 210, 62, 'RETRY', () => this.retry(), { color: 0xff7a3d, size: 28 }));
    c.add(button(this, 116, top + h - 58, 112, 62, 'HUB', () => this.scene.start('hub'), { color: 0x5b3bb0, size: 22 }));
    c.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 420, ease: 'Back.easeOut' });
    this.time.delayedCall(500, () => { this.canRestart = true; });
  }

  // ---------- test bot (?auto) ----------

  bot(real) {
    this.botCd -= real;
    if (this.botCd > 0) return;
    if (this.state === 'ready') { this.botCd = 0.5; return this.press(); }
    if (this.state === 'over') { if (this.canRestart) { this.botCd = 1.5; this.press(); } return; }
    const orb = this.orb, g = this.gates.find((q) => !q.smashed && q.x + CW / 2 + R > orb.x && q.x - orb.x < 340);
    const target = g ? g.cy : GROUND_Y / 2;
    if (this.dim.mode === 'flip') {
      const down = this.gravSign > 0;
      if ((down && orb.y > target + 25) || (!down && orb.y < target - 25)) { this.press(); this.botCd = 0.15; }
      return;
    }
    const pred = orb.y + this.vy * 0.12;
    if (this.dim.gravity > 0 ? pred > target + 14 : pred < target - 14) { this.press(); this.botCd = 0.12; }
  }
}
