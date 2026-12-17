// =============================================================
//  Boot
// =============================================================
'use strict';
(function () {
  Save.load();
  buildSprites();
  buildDecor();
  loadCharacters().then(() => {
    const q = new URLSearchParams(location.search);
    // testing hooks: ?stage=N jumps straight into a stage, ?scene=title|map|intro|ending|credits
    if (q.has('stage')) {
      const n = +q.get('stage');
      Save.data.unlocked = Math.max(Save.data.unlocked, n + 1);
      const go = () => { Text.cache.clear(); startEngine(new GameScene(n)); };
      document.fonts.load('12px Galmuri11').then(go, go);
    } else if (q.has('scene')) {
      const go = () => {
        Text.cache.clear();
        const s = q.get('scene');
        startEngine(s === 'map' ? new MapScene() : s === 'intro' ? new StoryScene(STORY_INTRO, () => setScene(new MapScene())) : s === 'ending' ? new StoryScene(STORY_END, () => setScene(new CreditsScene())) : s === 'credits' ? new CreditsScene() : new TitleScene());
      };
      document.fonts.load('12px Galmuri11').then(go, go);
    } else startEngine(new BootScene());
  });
  window.Game = Game; window.Engine = Engine; window.Input = Input; window.Save = Save;
})();
