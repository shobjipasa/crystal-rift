Save.load();
document.addEventListener('visibilitychange', () => { if (document.hidden) Save.persist(); });

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W * ZOOM, height: H * ZOOM,
  backgroundColor: '#0d0820',
  disableContextMenu: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [HubScene, HangarScene, PlayScene],
});
