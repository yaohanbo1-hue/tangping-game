// Preparation duration belongs to a new preparation, not to loading or waiting.
const {createGame}=require('./runtime');
const assert=require('node:assert/strict');
const match=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-8,msg+': '+a+' vs '+b);
let cases=0;
for(const [trial,mul] of [[null,1],['thin_doors',1],['rushing_night',.9],['sealed_arts',1.15]])
for(const [diff,base] of [['normal',1],['hard',.85],['hell',.70]])
for(const extra of [1,2]){
  const g=createGame(884),run=g.run;
  const scale=base*extra*mul;
  const reload=()=>run('newGame(JSON.parse(JSON.stringify(SaveSystem.capture())))');
  assert.equal(run(`newGame();menuDiff='${diff}';menuExperience='combat';
    META.inv={fastPrep:1};META.equipped=${extra===2?'["fastPrep"]':'[]'};
    startRun(${JSON.stringify(trial)})`),true,'real selection/start');
  match(run('G.prepTotal'),34*scale,'initial period');
  run('updateWave(3)');reload();
  match(run('G.prepTimer'),34*scale-3,'stored preparation does not compound');
  for(const wave of [1,40]){
    // Use the real completion routine with a fixture wave and cleared queues.
    run(`G.wave=${wave-1};startWave();G.spawnQueue=[];G.bossQueue=[];G.enemies=[];endWave();`);
    const duration=Math.max(12,24-wave*.16)*scale;
    match(run('G.prepTimer'),duration,'next preparation for '+trial);
    run('newGame(loadSave(0));updateWave(1.25);');
    reload();reload();
    match(run('G.prepTotal'),duration,'round trip does not change total');
    match(run('G.prepTimer'),duration-1.25,'round trip keeps spent time');
    const before=run('G.gold');
    run('Cmd.skipPrep()');
    match(run('G.gold'),before+Math.round((duration-1.25)*3),'single preparation reward');
    reload();
    match(run('G.prepTimer'),duration,'restarting a wave uses its stored full period');
    const paid=run('G.gold');run('Cmd.skipPrep()');
    match(run('G.gold'),paid,'no extra reward on retry');
    run(`globalThis.old=JSON.parse(JSON.stringify(SaveSystem.capture()));old.run.prepTotal=9.7;newGame(old)`);
    match(run('G.prepTimer'),9.7,'do not rewrite older recorded values');
    run('delete old.run.prepTotal;newGame(old)');
    match(run('G.prepTimer'),Math.max(12,24-(wave+1)*.16)*scale,'missing duration fallback respects the selected trial');
    run('Cmd.skipPrep()');
  }
  assert.deepEqual(g.errors,[]);cases++;
}
console.log(cases+' game configurations: initial/later preparation, save/continue, retry, missing timer and single bonus passed.');
