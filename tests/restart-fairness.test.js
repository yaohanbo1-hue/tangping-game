// Node only: isolated per-run storage, actual command bus, save migration,
// simulation clock and story callbacks. No injected file affects a player's saves.
const assert = require('node:assert/strict');
const {createGame} = require('./runtime');
const serial = g => g.run('JSON.stringify(SaveSystem.capture())');
const restore = g => g.run('newGame(' + serial(g) + ')');
const state = g => JSON.parse(g.run(`JSON.stringify({
  gold:G.gold, power:G.power, souls:G.souls, grow:G.grow, growTimer:G.growTimer,
  goldTotal:G.stats.goldTotal, freeze:G.skills.freeze, hp:G.bed.hp, shield:G.bed.shield,
  door:G.doors[0].hp, wave:G.wave, mode:G.mode, experience:G.experience
})`));
const tick = (g, frames) => g.run('for(let i=0; i<' + frames + '; i++) {statFrame++; step(1/60);}');

for (const mode of ['limited','unlimited']) for (const experience of ['combat','story']) {
  const g = createGame(93811), run = code => g.run(code);
  run(`newGame(); G.experience='${experience}'; G.mode='${mode}'; paused=false; StoryFlow.setPlayback(true);
    G.wave=3; G.gold=150; G.prepTimer=G.prepTotal=34;`);
  const grants = [run('G.gold')];
  run('Cmd.skipPrep()');
  grants.push(run('G.gold'));
  assert.equal(run('G.wave'),4);
  assert.equal(run('G.waveStartGold'),252,'the first ordinary summon keeps its full 34 × 3 bonus');
  for (let i=0;i<2;i++) {
    assert.ok(run('saveGame(1)'));
    run('newGame(loadSave(1))');
    assert.ok(run('G.resumeWave && G.state==="build" && G.wave===4'));
    if (i===1) restore(g); // A re-save *before* restarting must also remember this.
    run('Cmd.skipPrep(); Cmd.skipPrep();');
    grants.push(run('G.gold'));
    assert.equal(run('G.wave'),4);
    assert.ok(!run('G.texts.some(t=>String(t.t).includes("提前召唤 +"))'));
    g.advance(2400);
  }
  assert.deepEqual(grants,[150,252,252,252],'same-wave reload does not mint gold');
  run(`G.skills.freeze=25; G.growTimer=7.9; G.bed.hp=240; G.fate.bedRegen=8; G.doors[0].hp=190;
    G.waveStartGold=G.gold=5000; G.power=10; tryBuild('generator',0,0); tryBuild('repair',0,1); tryBuild('miner',0,2);`);
  restore(g);
  const start = state(g);
  tick(g,120);
  assert.deepEqual(state(g),start,'waiting for a retry allows layout, not a second payout, heal or cooldown');
  assert.ok(Math.abs(run('G.prepTimer')-32)<1e-8);
  assert.ok(run('Cmd.build("turret",1,0)'),'building remains a real, paid command');
  const paid = state(g);
  assert.equal(paid.gold,start.gold-run('BUILD_DEFS.turret.cost.gold'));
  restore(g);
  assert.deepEqual(state(g),paid,'no refund on another save during retry');
  run('G.prepTimer=.01;');
  tick(g,1);
  assert.ok(run('G.state==="wave" && G.wave===4 && !G.resumeWave'));
  assert.equal(run('G.waveStartGold'),paid.gold,'timeout follows the no-bonus path');
  run('G.enemies=[];G.bossQueue=[];G.spawnQueue=[];endWave();');
  const ordinary = state(g);
  tick(g,60);
  assert.ok(run('G.gold')>ordinary.gold && run('G.power')>ordinary.power && run('G.skills.freeze')<ordinary.freeze,'next real preparation resumes normal production and cooldowns');
  restore(g);
  assert.ok(!run('G.resumeWave'));
  const expected = run('G.gold+Math.round(G.prepTimer*3)');
  run('Cmd.skipPrep()');
  assert.equal(run('G.waveStartGold'),expected,'a saved normal preparation still pays once');
  assert.equal(run('G.wave'),5);
  assert.deepEqual(g.errors,[]);
}

for (const version of [6,7]) {
  const g = createGame(87);
  g.run(`newGame();G.experience='combat';G.wave=4;G.gold=70;startWave();
    globalThis.snap=JSON.parse(JSON.stringify(SaveSystem.capture()));snap.v=${version};
    delete snap.run.resumeWave;delete snap.run.skills;delete snap.run.nightWatch;
    newGame(SaveSystem.migrate(snap));updateWavePreview();`);
  assert.equal(g.run('SaveSystem.VERSION'),7);
  assert.equal(g.run('G.skills.freeze'),0);
  assert.equal(g.elements.get('forecastTitle').textContent,'重开 · 第 5 波');
  assert.match(g.elements.get('forecastEnemies').innerHTML,/BOSS/);
  const before = g.run('G.gold');
  g.run('Cmd.skipPrep()');
  assert.equal(g.run('G.gold'),before);
  assert.ok(g.run('G.wave===5 && G.bossQueue.length===1'));
  g.run('newGame();G.wave=4;updateWavePreview();');
  assert.equal(g.elements.get('forecastTitle').textContent,'下一波 · 第 5 波','preview key distinguishes normal and replay of the same number');
  assert.deepEqual(g.errors,[]);
}

// Story presentation is delayed by 800 ms. Saving in that interval must not
// silently eat the choice, even if a manual pause was already held.
for (const held of [true,false]) {
  const g = createGame(8723);
  g.run(`newGame();G.experience="story";paused=${held};StoryFlow.setPlayback(true);startWave();`);
  g.advance(300); restore(g); g.run('Cmd.skipPrep()');
  g.advance(550);
  assert.equal(g.run('currentStory'),null,'timer from previous run is isolated');
  g.advance(300);
  assert.ok(g.run('paused && currentStory===WAVE_STORY[0] && G.storyState.events["wave:1"].status==="pending"'),'the missing choice is presented after restart');
  const beforeChoice=g.run('G.gold');
  g.run('StoryFlow.setPlayback(false)');
  assert.equal(g.run('paused'),held,'only the story-owned pause is released');
  const settled = g.run('G.gold');
  assert.equal(settled,beforeChoice,'disabling playback never submits a paid branch');
  restore(g); g.run('StoryFlow.setPlayback(true);Cmd.skipPrep()'); g.advance(2500);
  assert.equal(g.run('currentStory'),null,'already settled choices do not reopen');
  assert.equal(g.run('G.gold'),settled,'already settled choices do not pay twice');
  assert.deepEqual(g.errors,[]);
}
console.log('Restart fairness: story/combat × finite/endless, v6/v7, one bonus, recovery, timer and pause ownership passed.');
