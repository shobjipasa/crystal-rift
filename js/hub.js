// Hub (main menu, missions, streak, codex) and Hangar (skins + upgrades).

class HubScene extends Phaser.Scene {
  constructor() { super('hub'); }

  create() {
    makeTextures(this);
    fitCamera(this);
    Sfx.init(this);
    Save.rollDay(dayKey());
    Save.persist();
    if (AUTO) { this.scene.start('play', { daily: AUTO_DAILY }); return; }
    const s = Save.data;

    // The hub shows a random dimension you've already discovered.
    this.dimIdx = Phaser.Utils.Array.GetRandom(s.discovered);
    this.dim = DIMENSIONS[this.dimIdx];
    this.backdrop = buildBackdrop(this, this.dimIdx);
    this.ground = this.add.tileSprite(0, GROUND_Y, W, H - GROUND_Y, 'ground').setOrigin(0).setTint(this.dim.ground).setDepth(7);
    this.add.image(0, 0, 'vignette').setOrigin(0).setDepth(15);
    this.ui = this.add.container(0, 0).setDepth(20);

    this.drawTopBar();

    const title = label(this, W / 2, 168, 'CRYSTAL\nRIFT', 70).setLineSpacing(-16);
    const grd = title.context.createLinearGradient(0, 0, 0, title.height);
    grd.addColorStop(0, '#fff3c4'); grd.addColorStop(0.5, '#ffb35c'); grd.addColorStop(1, '#ff5f8f');
    title.setFill(grd);
    this.tweens.add({ targets: title, y: 176, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.ui.add(title);

    this.skin = SKINS.find((k) => k.id === s.skin) || SKINS[0];
    this.orb = this.add.image(W / 2, 330, 'orb_' + this.skin.id).setOrigin(0.5, 62 / 112).setScale(0.85).setDepth(10);
    const trail = this.add.particles(0, 0, 'spark', {
      speed: { min: 40, max: 140 }, angle: { min: 165, max: 195 }, scale: { start: 0.8, end: 0 }, alpha: { start: 0.9, end: 0 },
      lifespan: 520, frequency: 30, blendMode: 'ADD', tint: this.skin.trail,
    }).setDepth(9);
    trail.startFollow(this.orb, -30, 6);
    this.tweens.add({ targets: this.orb, y: 312, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    const missionsDone = s.missions.list.filter((m) => m.done).length;
    const affordable = SKINS.some((k) => !s.skins.includes(k.id) && s.level >= k.level && s.shards >= k.price) ||
      UPGRADES.some((u) => s.upgrades[u.id] < u.costs.length && s.shards >= u.costs[s.upgrades[u.id]]);
    const dailySub = s.daily.ghost ? `Today's best ${s.daily.best} · race your ghost` : 'New course every day · beat your ghost';

    this.ui.add(button(this, W / 2, 450, 280, 76, 'PLAY', () => this.startRun(false), { color: 0xff7a3d, size: 34, sub: `BEST ${s.best}` }));
    this.ui.add(button(this, W / 2, 538, 280, 62, 'DAILY RIFT', () => this.startRun(true), { color: 0x23a08c, size: 24, sub: dailySub }));
    const hangar = button(this, W / 2 - 72, 618, 136, 58, 'HANGAR', () => this.scene.start('hangar'), { color: 0x5b3bb0, size: 20, sub: affordable ? 'New unlock ready!' : 'Skins · Upgrades' });
    this.ui.add(hangar);
    if (affordable) this.tweens.add({ targets: hangar, scale: 1.06, duration: 500, yoyo: true, repeat: -1 });
    this.ui.add(button(this, W / 2 + 72, 618, 136, 58, 'MISSIONS', () => this.showMissions(), { color: 0x5b3bb0, size: 20, sub: `${missionsDone}/3 done today` }));

    this.drawCodex();

    this.input.keyboard.on('keydown-SPACE', () => this.startRun(false));
    this.input.keyboard.on('keydown-ENTER', () => this.startRun(false));
    this.time.addEvent({ delay: 340, loop: true, callback: () => Sfx.beat(this.dim) });

    if (Save.pendingStreak) {
      const reward = Save.pendingStreak;
      Save.pendingStreak = 0;
      this.time.delayedCall(350, () => this.showStreak(reward));
    }
  }

  startRun(daily) { this.scene.start('play', { daily }); }

  drawTopBar() {
    const s = Save.data, g = this.add.graphics(), f = s.xp / xpNeed(s.level);
    g.fillStyle(0x12082a, 0.78).fillRoundedRect(14, 16, 212, 58, 29);
    g.fillStyle(0x7a4fd6).fillCircle(45, 45, 24);
    g.lineStyle(3, 0xffd24a).strokeCircle(45, 45, 24);
    g.fillStyle(0x000000, 0.5).fillRoundedRect(78, 38, 134, 10, 5);
    g.fillStyle(0xffd24a).fillRoundedRect(78, 38, Math.max(10, 134 * f), 10, 5);
    this.ui.add([g,
      label(this, 45, 45, String(s.level), 22),
      label(this, 78, 27, `PILOT LV ${s.level}`, 13, '#fff3c4', { ox: 0 }),
      label(this, 78, 61, `DAY ${s.streak.count} STREAK`, 12, '#ffb36b', { ox: 0 }),
    ]);
    const sc = shardCounter(this, W - 84, 40, s.shards);
    this.ui.add(sc.parts);
    const mute = button(this, W - 84, 88, 120, 32, s.muted ? 'SOUND OFF' : 'SOUND ON', () => {
      s.muted = !s.muted;
      Sfx.setMuted(s.muted);
      mute.label.setText(s.muted ? 'SOUND OFF' : 'SOUND ON');
      Save.persist();
    }, { size: 13, color: 0x3a2570 });
    this.ui.add(mute);
  }

  drawCodex() {
    const s = Save.data;
    this.ui.add(label(this, W / 2, 694, `DIMENSIONS DISCOVERED ${s.discovered.length}/${DIMENSIONS.length}`, 14, '#d9c8ff'));
    const info = label(this, W / 2, 772, 'Fly through a RIFT to discover new worlds', 13, '#cdbdf5', { stroke: false });
    this.ui.add(info);
    DIMENSIONS.forEach((d, i) => {
      const x = W / 2 + (i - 2) * 58, y = 734, known = s.discovered.includes(i), g = this.add.graphics();
      g.fillStyle(known ? d.crystal : 0x1a1030, 1).fillCircle(x, y, 20);
      g.lineStyle(2, 0xffffff, known ? 0.85 : 0.25).strokeCircle(x, y, 20);
      const zone = this.add.zone(x, y, 46, 46).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => { Sfx.click(); info.setText(known ? `${d.name}: ${d.rule}` : 'Undiscovered. Keep flying deeper.'); });
      this.ui.add([g, label(this, x, y, known ? ROMAN[i] : '?', 15, known ? '#1c0b3a' : '#6a5a8a', { stroke: false }), zone]);
    });
  }

  showMissions() {
    const s = Save.data, { c, close } = modal(this, 420, 520, 'DAILY MISSIONS'), top = -260;
    s.missions.list.forEach((m, i) => {
      const y = top + 108 + i * 90, g = this.add.graphics(), f = m.progress / m.goal;
      g.fillStyle(m.done ? 0x123d2c : 0x2a1a55, 0.92).fillRoundedRect(-190, y - 34, 380, 76, 16);
      g.fillStyle(0x000000, 0.45).fillRoundedRect(-170, y + 14, 250, 10, 5);
      g.fillStyle(m.done ? 0x6dffb0 : 0xffd24a).fillRoundedRect(-170, y + 14, Math.max(10, 250 * f), 10, 5);
      c.add([g,
        label(this, -170, y - 12, MISSIONS[m.type].text(m.goal), 17, m.done ? '#d8ffe9' : '#ffffff', { ox: 0 }),
        label(this, 92, y + 19, `${m.progress}/${m.goal}`, 13, '#d9c8ff', { ox: 0, stroke: false }),
        label(this, 172, y - 12, m.done ? '✓' : `+${m.reward} ◆`, m.done ? 26 : 17, m.done ? '#6dffb0' : '#ffd24a', { ox: 1 }),
      ]);
    });
    const by = top + 108 + 3 * 90;
    c.add(label(this, 0, by - 18, s.missions.bonusPaid ? 'ALL DONE · BONUS COLLECTED ✓' : `Finish all three: +${MISSION_BONUS} ◆ bonus`, 16, '#ffd24a'));
    c.add(label(this, 0, by + 14, `Login streak DAY ${s.streak.count} · tomorrow +${streakReward(s.streak.count + 1)} ◆`, 14, '#ffb36b', { stroke: false }));
    const ms = msToMidnight();
    c.add(label(this, 0, by + 40, `New missions in ${Math.floor(ms / 36e5)}h ${Math.floor(ms / 6e4) % 60}m`, 14, '#cdbdf5', { stroke: false }));
    c.add(button(this, 0, 205, 180, 54, 'CLOSE', close, { size: 22 }));
  }

  showStreak(reward) {
    const s = Save.data, { c, close } = modal(this, 360, 340, 'DAILY STREAK', 0xff9b6a), g = this.add.graphics();
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 40, on = i < Math.min(s.streak.count, 7);
      g.fillStyle(on ? 0xff9b6a : 0x2a1a55).fillCircle(x, -22, 13);
      g.lineStyle(2, 0xffffff, on ? 0.8 : 0.2).strokeCircle(x, -22, 13);
    }
    c.add([
      label(this, 0, -84, `DAY ${s.streak.count}`, 54, '#ffb36b'), g,
      label(this, 0, 24, `+${reward} ◆`, 34, '#ffd24a'),
      label(this, 0, 64, s.streak.count >= 7 ? 'Max streak bonus! Keep it alive.' : `Come back tomorrow for +${streakReward(s.streak.count + 1)} ◆`, 14, '#f3eaff', { stroke: false }),
      button(this, 0, 122, 200, 56, 'COLLECT', () => { close(); Sfx.level(); this.cameras.main.flash(200, 255, 220, 150); }, { color: 0xff7a3d, size: 24 }),
    ]);
  }

  update(time, delta) {
    const dt = delta / 1000;
    this.backdrop.layers.forEach(([ts, f]) => { ts.tilePositionX += 70 * f * dt; });
    this.ground.tilePositionX += 70 * dt;
    if (this.skin.prism) this.orb.setTint(Phaser.Display.Color.HSVToRGB((time / 3000) % 1, 0.55, 1).color);
  }
}

class HangarScene extends Phaser.Scene {
  constructor() { super('hangar'); }

  create(data) {
    fitCamera(this);
    const s = Save.data;
    this.dim = DIMENSIONS[Phaser.Utils.Array.GetRandom(s.discovered)];
    this.backdrop = buildBackdrop(this, DIMENSIONS.indexOf(this.dim));
    this.add.rectangle(W / 2, H / 2, W, H, 0x0a0420, 0.6).setDepth(14);
    this.ui = this.add.container(0, 0).setDepth(20);
    this.ui.add(label(this, W / 2, 56, 'HANGAR', 38, '#fff3c4'));
    this.ui.add(button(this, 60, 56, 92, 40, '‹ HUB', () => this.scene.start('hub'), { size: 16, color: 0x3a2570 }));
    const sc = shardCounter(this, W - 80, 56, s.shards);
    this.ui.add(sc.parts);
    this.shardText = sc.text;
    this.tabs = [['skins', 'SKINS'], ['upgrades', 'UPGRADES']].map(([id, name], i) => button(this, W / 2 + (i ? 84 : -84), 120, 160, 46, name, () => this.showTab(id), { size: 18, color: 0x5b3bb0 }));
    this.ui.add(this.tabs);
    this.content = this.add.container(0, 0).setDepth(20);
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('hub'));
    this.time.addEvent({ delay: 340, loop: true, callback: () => Sfx.beat(this.dim) });
    this.showTab((data && data.tab) || 'skins');
  }

  showTab(tab) {
    this.tab = tab;
    this.content.removeAll(true);
    this.prisms = [];
    this.tabs.forEach((b, i) => b.setAlpha((i === 0) === (tab === 'skins') ? 1 : 0.5));
    if (tab === 'skins') this.renderSkins(); else this.renderUpgrades();
    this.shardText.setText(String(Save.data.shards));
  }

  renderSkins() {
    const s = Save.data;
    SKINS.forEach((k, i) => {
      const x = W / 2 + ((i % 3) - 1) * 152, y = 258 + Math.floor(i / 3) * 176;
      const owned = s.skins.includes(k.id), equipped = s.skin === k.id, locked = !owned && s.level < k.level;
      const card = this.add.container(x, y), g = this.add.graphics();
      g.fillStyle(equipped ? 0x3a2470 : 0x1d1140, 0.94).fillRoundedRect(-68, -80, 136, 160, 20);
      g.lineStyle(3, equipped ? 0xffd24a : 0xb48cff, equipped ? 1 : 0.4).strokeRoundedRect(-68, -80, 136, 160, 20);
      const orb = this.add.image(0, -26, 'orb_' + k.id).setOrigin(0.5, 62 / 112).setScale(0.62);
      if (locked) orb.setTint(0x222233);
      else if (k.prism) this.prisms.push(orb);
      const status = equipped ? 'EQUIPPED' : owned ? 'TAP TO EQUIP' : locked ? `LOCKED · LV ${k.level}` : `${k.price} ◆`;
      const color = equipped ? '#ffd24a' : owned ? '#cdbdf5' : locked ? '#8a7aa8' : s.shards >= k.price ? '#6dffb0' : '#ff8fb8';
      card.add([g, orb, label(this, 0, 36, k.name, 17), label(this, 0, 60, status, 13, color)]);
      card.setSize(136, 160).setInteractive({ useHandCursor: true });
      card.on('pointerup', () => this.pickSkin(k, card));
      this.content.add(card);
    });
  }

  pickSkin(k, card) {
    const s = Save.data;
    if (s.skins.includes(k.id)) {
      s.skin = k.id; Sfx.click();
    } else if (s.level >= k.level && s.shards >= k.price) {
      s.shards -= k.price; s.skins.push(k.id); s.skin = k.id;
      Sfx.level(); this.cameras.main.flash(250, 255, 230, 150);
    } else {
      Sfx.deny();
      this.tweens.add({ targets: card, x: card.x + 6, duration: 50, yoyo: true, repeat: 3 });
      return;
    }
    Save.persist();
    this.showTab('skins');
  }

  renderUpgrades() {
    const s = Save.data;
    UPGRADES.forEach((u, i) => {
      const lvl = s.upgrades[u.id], max = u.costs.length, cost = u.costs[lvl];
      const row = this.add.container(W / 2, 226 + i * 112), g = this.add.graphics();
      g.fillStyle(0x1d1140, 0.94).fillRoundedRect(-210, -48, 420, 96, 20);
      g.lineStyle(2, 0xb48cff, 0.4).strokeRoundedRect(-210, -48, 420, 96, 20);
      for (let p = 0; p < max; p++) g.fillStyle(p < lvl ? 0xffd24a : 0x3a2a5a).fillRoundedRect(-190 + p * 30, 22, 24, 10, 5);
      row.add([g,
        label(this, -190, -22, u.name, 22, '#ffffff', { ox: 0 }),
        label(this, -190, 2, lvl >= max ? 'Fully upgraded' : u.desc(lvl), 13, '#cdbdf5', { ox: 0, stroke: false }),
      ]);
      if (lvl >= max) row.add(label(this, 140, 0, 'MAX', 22, '#ffd24a'));
      else row.add(button(this, 140, 0, 118, 52, `${cost} ◆`, () => this.buyUpgrade(u), { size: 19, color: s.shards >= cost ? 0x23a08c : 0x4a3a6a }));
      this.content.add(row);
    });
    this.content.add(label(this, W / 2, 690, 'Upgrades last forever and apply to every run.', 14, '#cdbdf5', { stroke: false }));
  }

  buyUpgrade(u) {
    const s = Save.data, cost = u.costs[s.upgrades[u.id]];
    if (s.shards < cost) { Sfx.deny(); return; }
    s.shards -= cost; s.upgrades[u.id]++;
    Sfx.level();
    Save.persist();
    this.showTab('upgrades');
  }

  update(time, delta) {
    this.backdrop.layers.forEach(([ts, f]) => { ts.tilePositionX += 50 * f * (delta / 1000); });
    const tint = Phaser.Display.Color.HSVToRGB((time / 3000) % 1, 0.55, 1).color;
    this.prisms.forEach((o) => o.setTint(tint));
  }
}
