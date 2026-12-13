// Scripted boundary cases: these use real wave, death, timer, save and reward
// handlers with a shortened queue. The independent campaign matrix covers play.
const assert = require('node:assert/strict');
const {createGame} = require('./runtime');
const plain = value => JSON.parse(JSON.stringify(value));
const snapshot = g => plain(g.run(`({
  state:G.state, wave:G.wave, over:G.over, runs:META.runs, history:META.runHistory.length,
  gold:META.gold, endingIds:META.endingIds, trial:META.trialsCleared,
  cleared:G.cleared||0, rebuilds:G.rebuilds||0
})`));
const advance = (g, frames) => {
  for(let n=0;n<frames;n++) {
    g.run('if(!paused&&!G.over){statFrame++;step(1/60);}');
    g.advance(1000/60);
  }
};
function fixture({mode='limited', experience='combat', target=60, survivors=false, trial=false, admin=false}={}) {
  const g=createGame(331);
  g.run(`newGame();G.mode='${mode}';G.experience='${experience}';G.admin=${admin};
    G.trialId=${trial} ? POSTGAME_TRIALS[0].id : null;
    G.winWave=${target}===30?30:0;G.wave=finalWave()-1;G.gold=150;paused=false;
    if(G.experience==='story'){
      const scene=WAVE_STORY.find(s=>s.wave===55);
      StoryFlow.settle(scene,scene.choices[0],'manual');
    }
    saveGame(0);startWave();
    G.spawnQueue=[];G.bossQueue=[];
    if(G.experience==='story'){
      const scene=WAVE_STORY.find(s=>s.wave===60);
      StoryFlow.settle(scene,scene.choices[1],'manual');
    }`);
  g.advance(2400);
  g.run(`const lastBoss=spawnEnemy('final',G.wave,1);
    if(${survivors})globalThis.tailEnemy=spawnEnemy('grunt',G.wave,2);
    killEnemy(lastBoss);killEnemy(lastBoss);`);
  return g;
}

// On the old build, a 367 ms window already exposed a clickable preparation.
// A fast click advanced to 61 and the old timer awarded victory for the wrong wave.
for(const settings of [{},{experience:'story'},{target:30},{trial:true},{survivors:true}]) {
  const g=fixture(settings), limit=settings.target||60;
  advance(g,22);
  assert.equal(g.run('G.state'),'wave','never show a new preparation during the end animation');
  assert.equal(g.run('loadSave(0).run.wave'),limit-1,'no invalid final-preparation autosave');
  g.run('Cmd.skipPrep();Cmd.skipPrep()');
  assert.equal(g.run('G.wave'),limit);
  g.advance(1200);
  const a=snapshot(g);
  assert.equal(a.state,'win');
  assert.equal(a.wave,limit);
  assert.equal(a.over,true);
  assert.equal(a.history,1);
  assert.equal(a.runs,1);
  assert.equal(a.trial.length,settings.trial?1:0);
  assert.equal(a.endingIds.length,settings.experience==='story'?1:0);
  assert.equal(a.gold,g.run('G.lastReward'));
  assert.equal(g.run('loadSave(0)'),null);
  g.run('gameWin();gameOver();Cmd.skipPrep();');g.advance(4000);
  assert.deepEqual(snapshot(g),a,'settlement, trial bonus and endings are single-shot');
  assert.deepEqual(g.errors,[]);
}

// A late hazard cannot revoke a finite victory after the required final kill.
{
  const g=fixture({survivors:true});
  g.run('G.bed.hp=0;gameOver()');g.advance(1800);
  assert.ok(g.run("G.over && G.state==='win' && G.wave===60 && META.runs===1 && META.runHistory.length===1"));
  assert.deepEqual(g.errors,[]);
}

// Saving in the delay still produces a battle restart. A stale callback must
// never affect a reload, a new game, or an administrator's jump in the same run.
{
  const g=fixture();advance(g,22);
  assert.ok(g.run('saveGame(1)'));
  assert.equal(g.run('loadSave(1).run.state'),'wave');
  g.run('newGame(loadSave(1));Cmd.skipPrep()');g.advance(1600);
  assert.ok(g.run("G.wave===60 && G.state==='wave' && !G.over && G.bossQueue[0]==='final' && !META.runs"));
  assert.deepEqual(g.errors,[]);
}
{
  const g=fixture({admin:true});
  g.run('jumpToWave(7)');g.advance(1800);
  assert.ok(g.run("G.wave===7&&G.state==='wave'&&!G.over&&!META.runs"));
  assert.deepEqual(g.errors,[]);
}
{
  const g=fixture();
  g.run("newGame();G.experience='combat';startWave()");g.advance(1800);
  assert.ok(g.run("G.wave===1&&G.state==='wave'&&!G.over&&!META.runs"));
  assert.deepEqual(g.errors,[]);
}
for(const target of [30,60]) for(const survivors of [true,false]) {
  const g=fixture({mode:'unlimited',target,survivors});
  advance(g,22);
  g.run('Cmd.skipPrep()');
  assert.equal(g.run('G.wave'),target);
  g.advance(1400);
  if(survivors) {
    assert.ok(g.run("G.state==='wave' && !G.cleared && !tailEnemy.dead"),'never mix live monsters and preparation');
    g.run('killEnemy(tailEnemy);updateEnemies(1/60);updateWave(1/60)');
    // Some seeds roll split affixes on the survivor. Its children count too.
    for(let i=0;i<10 && g.run('G.enemies.length');i++) {
      assert.ok(g.run("G.state==='wave' && !G.cleared"));
      g.run('for(const e of G.enemies.slice())killEnemy(e);updateEnemies(1/60);updateWave(1/60)');
    }
  }
  assert.ok(g.run("G.state==='build' && !G.over && G.cleared===1 && G.prepTimer===25 && G.prepTotal===25"));
  assert.ok(g.run(`loadSave(0).run.wave===${target} && !loadSave(0).run.resumeWave && loadSave(0).run.prepTimer===25`));
  g.run('gameWin();gameWin();G.bed.hp=0;gameOver();saveGame(1);newGame(loadSave(1));');
  assert.ok(g.run('!G.over && G.cleared===1 && G.rebuilds===1 && !META.runs'));
  const gold=g.run('G.gold');
  g.run('Cmd.skipPrep();gameWin();');g.advance(2400);
  assert.ok(g.run(`G.wave===${target}+1 && G.state==='wave' && !G.over && G.cleared===1`));
  assert.equal(g.run('G.waveStartGold'),gold+75,'legitimate post-final preparation pays once');
  assert.deepEqual(g.errors,[]);
}

// A v7 file written by the previous build could contain a completed finite
// wave as an ordinary preparation. Only a verifiable same-wave ledger is usable.
for(const target of [30,60]) for(const scenario of [
  'gap','admin','unlimited','earlier','overrun','mismatch','no-ledger','settled','trial',
  'mismatched-ledger','missing-summary','invalid-finances','v6','no-boss','invalid-target',
]){
  const g=createGame(815);
  const wave=target+(scenario==='earlier'?-1:scenario==='overrun'?1:scenario==='invalid-target'?5:0);
  g.run(`newGame();G.mode='${scenario==='unlimited'?'unlimited':'limited'}';G.experience='combat';
    G.wave=${wave};G.winWave=${target}===30?30:0;G.admin=${scenario==='admin'};
    G.state='${scenario==='settled'?'win':'build'}';G.stats.bossKills=1;G.stats.kills=2800;
    G.trialId=${scenario==='trial'} ? POSTGAME_TRIALS[0].id : null;
    G.gold=23177;G.souls=100;G.waveStartGold=501;G.waveSpentGold=46;G.waveStartSouls=54;G.waveSpentSouls=8;
    if(${scenario==='invalid-target'})G.winWave=G.wave;
    if(${scenario==='no-boss'})G.stats.bossKills=0;
    const file=SaveSystem.capture();
    if(${scenario==='no-ledger'})delete file.run.waveEcon;
    if(${scenario==='mismatched-ledger'})file.run.waveEcon.wave=G.wave+1;
    if(${scenario==='invalid-finances'})file.run.waveEcon.startGold=null;
    SaveSystem.write(1,file);
    if(${scenario==='v6'})Store.set(SaveSystem.KEY(1),JSON.stringify({...file,v:6}));
    const raw=Store.get(SaveSystem.KEY(1)),read=loadSave(1);
    if(${scenario==='mismatch'})read.meta.wave++;
    if(${scenario==='missing-summary'})delete read.meta;
    newGame(read);`);
  const repair=scenario==='gap'||scenario==='trial'&&target===60;
  assert.equal(g.run('!!G.resumeWave'),repair,scenario);
  assert.equal(g.run('G.wave'),wave);
  assert.equal(g.run('G.gold'),repair?455:23177);
  assert.equal(g.run('G.souls'),repair?46:100);
  assert.ok(g.run('Store.get(SaveSystem.KEY(1))===raw && !META.runs && SaveSystem.VERSION===7'));
  if(repair) {
    g.run('Cmd.skipPrep()');
    assert.ok(g.run(`G.wave===${target} && G.gold===455 && G.bossQueue[0]==='final'`));
  }
  assert.deepEqual(g.errors,[]);
}

// A lane absorbing more damage can still be intact. Never advise reinforcing
// an unbreached lane as if it broke or infer a location from an old total.
{
  const g=createGame(48);
  const hint=(leaks,lanes,damage)=>g.run(`Object.assign(G.stats,
    {leaks:${leaks},laneLeaks:${JSON.stringify(lanes)},laneDamage:${JSON.stringify(damage)}});
    runReviewMarkup().match(/<p>(.*?)<\\/p>/)[1]`);
  g.run('newGame()');
  assert.match(hint(1,[0,1,0],[4800,220,190]),/第 2 路出现破门/);
  assert.match(hint(2,[1,0,1],[100,4800,240]),/第 3 路出现破门/);
  assert.doesNotMatch(hint(0,[0,0,0],[3800,99,2600]),/出现破门/);
  assert.doesNotMatch(hint(0,[1,0,0],[3800,99,2600]),/出现破门/);
  assert.doesNotMatch(hint(2,undefined,[3800,99,2600]),/第 \d 路/);
  assert.match(hint(2,[0,0,0],[3800,99,2600]),/没有记录具体路线/);
  assert.deepEqual(g.errors,[]);
}
console.log('Final-wave boundary: interrupted transitions, single settlement, endless saves, schema-7 recovery and breach review passed.');
