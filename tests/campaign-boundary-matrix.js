// Explicit long-run check (not a per-edit smoke test):
// node tests/campaign-boundary-matrix.js
// Real purchases and combat at 60 Hz, two distinct response routes, no admin.
// Save/retry assertions use a separate in-memory runtime, never the running game.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {campaign} = require('./campaign-sim');
const {createGame} = require('./runtime');

function checkReplay(game, state, seed) {
  const raw = game.run('JSON.stringify(SaveSystem.capture())');
  const file = JSON.parse(raw), {run} = file;
  assert.equal(file.v,7);
  assert.equal(run.state,'wave');
  assert.equal(run.wave,state.wave);
  const replay = createGame(seed + run.wave);
  const restored = JSON.parse(replay.run(`newGame(JSON.parse(${JSON.stringify(raw)}));
    const before = G.gold;
    saveGame(1); newGame(loadSave(1)); Cmd.skipPrep();
    const first = [G.wave,G.gold,G.souls,G.experience,G.mode,G.cleared||0];
    saveGame(1); newGame(loadSave(1)); Cmd.skipPrep();
    JSON.stringify({before,first,second:[G.wave,G.gold,G.souls,G.experience,G.mode,G.cleared||0],
      final:G.bossQueue.includes('final'),replay:G.resumeWave,state:G.state,runs:META.runs});`));
  const ledger = run.waveEcon;
  const gold = Math.max(0,ledger.startGold-ledger.spentGold);
  const souls = Math.max(0,ledger.startSouls-ledger.spentSouls);
  assert.equal(restored.before,gold);
  assert.deepEqual(restored.first,[run.wave,gold,souls,run.experience,run.mode,run.wave>60?1:0]);
  assert.deepEqual(restored.second,restored.first,'no extra preparation reward on a second retry');
  assert.equal(restored.state,'wave');
  assert.equal(restored.replay,false);
  assert.equal(restored.final,run.wave===60);
  assert.equal(restored.runs,0);
  assert.deepEqual(replay.errors,[]);
}

const out = path.resolve(__dirname,'..','artifacts','campaign-boundary-matrix.json');
fs.mkdirSync(path.dirname(out),{recursive:true});
const rows=[], endings=new Set();
for(const seed of [20261106,8921]) for(const mode of ['limited','unlimited']) {
  for(const experience of ['story','combat']) for(const difficulty of ['normal','hard','hell']) {
    const config={seed,mode,experience,difficulty};
    const endless=mode==='unlimited', story=experience==='story';
    const responses={55:seed===8921?1:0,60:difficulty==='hard'?1:0};
    const checkpoints=[];
    const res=campaign({...config, responses, maxWave:endless?125:60, seconds:18000,
      onCheckpoint(game, state) {
        if([1,30,55,59,60,61,65,120,122,125].includes(state.wave)){
          checkReplay(game,state,seed);
          checkpoints.push(state.wave);
        }
      }});
    assert.deepEqual(res.errors,[]);
    assert.equal(res.paused,false);
    assert.equal(res.admin,false);
    assert.equal(Object.keys(res.prizes).length,0);
    assert.equal(res.stop,endless?'wave-limit':'win');
    assert.equal(res.won,!endless);
    assert.equal(res.wave,endless?126:60);
    assert.equal(res.samples.length,res.wave);
    assert.ok(res.samples.every((sample,i)=>sample.wave===i+1));
    assert.equal(res.bosses.filter(b=>b.boss==='final').length,1);
    assert.ok(res.bosses.every(b=>b.phases.length===b.expectedPhases));
    assert.equal(res.cleared,endless?1:0);
    assert.equal(res.runs,endless?0:1);
    assert.equal(res.history,res.runs);
    assert.equal(res.endingIds.length,story&&!endless?1:0);
    assert.equal(checkpoints.length,endless?10:5);
    if(story) {
      for(const wave of [55,60]) {
        const dialogs=res.dialogs.filter(d=>d.key==='wave:'+wave);
        assert.equal(dialogs.length,1);
        assert.equal(dialogs[0].choice,responses[wave]);
      }
      if(!endless) endings.add(res.endingIds[0]);
    }else assert.equal(res.videos,0);
    const {wave,stop,seconds,kills,leaks,rebuilds,cleared,runs,history,videos,endingIds}=res;
    const row={...config,wave,stop,seconds,kills,leaks,rebuilds,cleared,runs,history,videos,endingIds,checkpoints};
    rows.push(row); console.log(JSON.stringify(row));
    fs.writeFileSync(out,JSON.stringify({note:'Synthetic player; 60 Hz combat. Replay snapshots checked in isolated memory.',rows},null,2));
  }
}
assert.equal(endings.size,4,'both binary decisions produce all four finite endings');
console.log('24 campaigns and 180 isolated double-retry checkpoints passed.');
