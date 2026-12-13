// node tests/night-ledger.test.js
// Optional story and independent cosmetic collection. Real game + save modules,
// no DOM and no hooks added to production.
const assert = require('node:assert/strict');
const {createGame}=require('./runtime');
const games=[];
const make=(seed=307)=>{
  const g=createGame(seed);
  g.run('newGame();paused=false;SFX.on=false;StoryFlow.setPlayback(false)');
  games.push(g); return g;
};
const data=(g,expression)=>JSON.parse(g.run('JSON.stringify('+expression+')'));
const state=g=>data(g,'NightLedger.view()');
const act=(g,key)=>data(g,'NightLedger.inspect('+JSON.stringify(key)+')');
const save=g=>data(g,'SaveSystem.capture()');
let checks=0;
const check=(condition,why)=>{assert.ok(condition,why);checks++};
const same=(a,b,why)=>{assert.deepEqual(a,b,why);checks++};
const ordered=g=>state(g).rows.sort((a,b)=>b.time.localeCompare(a.time)).map(row=>row.key);
const project='JSON.stringify([G.gold,G.power,G.souls,G.fate,G.skills,G.stats,G.bed,G.doors,G.storyState,META.storySeen,META.endingIds,G.nightWatch,HiddenSecrets.view(),RainPrints.serialize()])';
const g=make(), run=g.run;
check(state(g).stage===0 && state(g).cards.every(c=>!c.title) && !state(g).ending,'unopened pages reveal neither ending nor text');
check(!run('NightLedger.back()||NightLedger.replay()') && !act(g,'__proto__') && !act(g,null),'unknown inputs ignored');
check(!act(g,'cat').ok && !act(g,'clock').ok && state(g).stage===0,'first decision is voluntary');
run('RainPrints.inspect("cat");HiddenSecrets.interact("clock");globalThis.before='+project+';Math.random=()=>{throw Error("ledger consumed a combat roll")};');
check(act(g,'lamp').ok&&!act(g,'door').ok&&act(g,'clock').ok,'warm surface develops at the clock');
same(ordered(g),['door','window','lamp'],'lamp and preparation: read by time, not screen order');
check(!act(g,'lamp').ok&&state(g).ink===0,'incorrect mark never erases or grants progress');
check(act(g,'door').ok&&!act(g,'door').ok&&state(g).ink===1,'duplicate stamp cannot advance');
check(state(g).clock==='03:06'&&run('NightLedger.back()')&&state(g).clock==='03:07','undo rewinds exactly one stamp');
for(const key of ordered(g))check(act(g,key).ok,'tap stamp '+key);
check(state(g).stage===3&&state(g).clock==='03:02'&&!act(g,'door').ok,'closing fold requires a choice');
check(act(g,'cat').ok && state(g).ending==='cap' && !act(g,'cat'),'first physical ending');
check(run('NightLedger.back()')&&act(g,'window').ok&&state(g).ending==='lantern'&&state(g).count===2,'change only the fold without repeating earlier beats');
check(run('NightLedger.replay()') && !run('NightLedger.replay()') && state(g).count===2,'reread keeps collected pages');
check(act(g,'window').ok&&act(g,'door').ok,'wet surface develops at the door');
same(ordered(g),['lamp','cat','clock'],'rain and preparation use different marks');
check(run('NightLedger.back()')&&state(g).stage===1&&run('NightLedger.back()')&&state(g).stage===0,'first decision is reversible');
act(g,'window');act(g,'door');act(g,'lamp');
const partial=data(g,'NightLedger.serialize()');
check(run('NightLedger.view("cap").reading')&&!run('NightLedger.view("moon").reading'),'read known art only');
same(data(g,'NightLedger.serialize()'),partial,'reading a page does not replace the active puzzle');
act(g,'cat');act(g,'clock');act(g,'cat');
check(state(g).ending==='coat','rain and paper cat yield a paper coat');
run('NightLedger.back()');act(g,'window');
check(state(g).ending==='moon'&&state(g).count===4&&state(g).clock==='03:07','the actual room clock is restored');
same(JSON.parse(g.storage.get('tangping_night_ledger')).sort(),['cap','coat','lantern','moon'],'four unique local keepsakes');
check(run('before==='+project),'no rewards, plot acknowledgements, older discoveries or print progress touched');
check(!run('StoryKnowledge.canReveal(55)'),'early ledger never unlocks main truth');
run('HiddenSecrets.init()');
check(state(g).stage===0&&state(g).count===4,'a fresh run resets only the current page');

// Every meaningful input is a checkpoint, including interrupted battle saves.
for(const face of ['lamp','window'])for(const phase of ['build','wave']){
  const game=make();
  game.run('G.wave=8;G.state="'+phase+'";RainPrints.inspect("cat");HiddenSecrets.interact("clock");HiddenSecrets.interact("window");HiddenSecrets.interact("clock")');
  act(game,face);act(game,face==='lamp'?'clock':'door');
  const route=ordered(game);
  if(phase==='wave')same(route,face==='lamp'?['cat','door','clock']:['clock','window','lamp'],'combat ink differs from preparation');
  for(const key of [...route,'cat',null]){
    const shot=save(game);
    const restored=make(263);
    restored.run('newGame('+JSON.stringify(shot)+')');
    same(state(restored),state(game),'actual checkpoint across newGame: '+face+'/'+phase+'/'+state(game).stage);
    check(restored.run('HiddenSecrets.view().found===1&&RainPrints.view().step===1'),'original + print state imported independently');
    if(phase==='wave')check(restored.run('G.state==="build"&&G.resumeWave')&&state(restored).phase==='wave','ink is frozen across re-preparation');
    if(key){
      check(act(game,key).ok&&act(restored,key).ok,'resumed before '+key);
      same(state(restored),state(game),'continuation is deterministic');
    }
  }
  const old=save(game);
  old.run.hiddenSecrets.version=2;
  delete old.run.hiddenSecrets.ledger;
  const clean=make(161);
  clean.run('newGame('+JSON.stringify(old)+')');
  check(state(clean).stage===0&&state(clean).count===0&&clean.run('RainPrints.view().step===1'),'first-edition saves need no migration');
  game.run('newGame('+JSON.stringify(old)+')');
  check(state(game).stage===0&&state(game).count===1,'legacy import does not destroy local keepsakes');
}
const bad=make(17);
bad.storage.set('tangping_night_ledger','{broken');
for(const [raw,stage] of [
  [null,0],[{version:2,face:'window',found:['cap']},0],
  [{version:1,face:'constructor',found:['__proto__','fake']},0],
  [{version:1,face:'lamp',phase:'weird',ink:3,ending:'cap'},1],
  [{version:1,face:'lamp',phase:'wave',ink:4},1],
  [{version:1,face:'window',phase:'build',ink:'2'},1],
  [{version:1,face:'lamp',phase:'wave',ink:3,ending:'moon'},3],
  [{version:1,face:'window',phase:'build',ink:2,title:'<img src=x>',clock:'now',rows:['payload']},2],
]){
  bad.run('HiddenSecrets.init({ledger:'+JSON.stringify(raw)+'})');
  const current=state(bad);
  check(current.stage===stage && !current.count && !/payload|<img|now/.test(JSON.stringify(current)),'invalid state returns to last valid point');
}
bad.run('HiddenSecrets.init({ledger:{version:1,face:"lamp",phase:"wave",ink:3,ending:"coat",found:["coat","coat","fake",null]}})');
check(state(bad).stage===3&&state(bad).count===1,'known collectible cannot forge an incompatible ending');
bad.run('G.experience="combat"');
check(!bad.run('NightLedger.view()||NightLedger.inspect("window")||NightLedger.back()||NightLedger.replay()'),'pure combat is inert');
bad.run('G.experience="story";G.over=true');
check(!bad.run('NightLedger.view()||NightLedger.inspect("window")||NightLedger.back()'),'stale sessions cannot stamp paper');
const blocked=make(27);
blocked.run('localStorage.setItem=localStorage.getItem=()=>{throw Error("blocked")};HiddenSecrets.init()');
for(const key of ['lamp','clock','door','window','lamp','cat'])act(blocked,key);
blocked.run('HiddenSecrets.init()');
check(state(blocked).count===1 && data(blocked,'HiddenSecrets.serialize().ledger').found[0]==='cap','in-memory fallback remains exportable');

// No ledger interaction may advance game logic or change the next roll.
function trajectory(play) {
  const game=make(781);
  game.run('G.gold=G.power=5000;tryBuild("turret",0,0);tryBuild("frost",0,1);tryBuild("laser",0,2);G.wave=6;startWave()');
  const path=['lamp','clock','cat','door','clock','cat'];
  const frames=[];
  for(let i=0;i<480;i++){
    if(play&&i%60===0&&path.length)check(act(game,path.shift()).ok,'midbattle page interaction');
    game.run('statFrame++;step(1/60)');game.advance(1000/60);
    if(i%60===59)frames.push(data(game,'[G.wave,G.waveTime,G.stats,G.gold,G.power,G.souls,G.skills,G.doors,G.bed,G.enemies.map(e=>[e.type,e.x,e.hp]),G.spawnQueue,Math.random()]'));
  }
  check(state(game).count===(play?1:0)&&game.run('G.waveTime>7'),'real combat ticks while collecting');
  return frames;
}
same(trajectory(true),trajectory(false),'same-seed trajectories, enemies and future rolls');
for(const game of games) assert.deepEqual(game.errors,[]);
console.log('Reversed ledger: '+checks+' checks passed');
