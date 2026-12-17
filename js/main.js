Save.load();
document.addEventListener('visibilitychange', () => { if (document.hidden) Save.persist(); });

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W, height: H,
  backgroundColor: '#0d0820',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [HubScene, HangarScene, PlayScene],
});
