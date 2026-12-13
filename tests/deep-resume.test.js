// Deep dream saves are state snapshots, not new arrivals in a level.
// The VM owns its own storage and clock; only the combat queues are shortened.
const assert = require('node:assert/strict');
const {createGame} = require('./runtime');

function fixture(experience,mode) {
  const game=createGame(177);
  game.run(`newGame();initDreamUI();
    G.experience='${experience}';G.mode='${mode}';
    QuestSystem._s.idx=4;QuestSystem._ch('q5').done=true;
    StoryFlow.setPlayback(false);
    globalThis.finish=()=>{G.spawnQueue=[];G.bossQueue=[];G.enemies=[];updateWave(1/60);};
    globalThis.clearWave=()=>{startWave();finish();};
    globalThis.status=()=>JSON.stringify({
      level:DeepDream._active?.id, progress:DeepDream.getProgress()?.wave,
      diary:DreamDiary._entries.map(e=>e.id), completion:DreamDiary.getCompletionRate(),
      depth:DreamSound._ambientDepth, scale:DeepDream.getTimeScale(),
      souls:G.souls, gold:G.gold, runes:G.runeBag.map(r=>r.id)
    });`);
  return game;
}

let count=0;
for(const [i,first] of [15,30,45].entries()) {
  for(const experience of ['story','combat']) for(const mode of ['limited','unlimited']) {
    for(const done of [0,1,2]) {
      const g=fixture(experience,mode), run=s=>g.run(s);
      const label=[mode,experience,first,done].join('/');
      run(`G.wave=${first-1};for(let n=0;n<${done};n++)clearWave();`);
      if(!done) run('startWave();saveGame(1)'); // mid-wave retry
      const before=JSON.parse(run('status()'));
      assert.equal(before.depth,i+1);
      assert.equal(before.progress,done+1);
      run('StoryFlow.setPlayback(true);paused=false;shake=0');
      for(let n=0;n<3;n++) {
        const slot=done && !n ? 0 : 1;
        run('newGame(loadSave('+slot+'))');
        assert.deepEqual(JSON.parse(run('status()')),before,label+' reload '+n);
        assert.ok(run(`!paused && shake===0 && !_deepTransTimer &&
          $('deepDreamTransition').style.display!=='flex' &&
          $('storyDialog').dataset.inputLocked!=='true' && $('deepBanner').style.display==='flex'`),label);
        assert.equal(run('G.resumeWave'),!done);
        assert.ok(run('saveGame(1)'));
      }
      run(`StoryFlow.setPlayback(false);
        globalThis.paid=0;EventBus.on('deepDream:reward',()=>paid++);
        for(let n=${done};n<3;n++)clearWave();`);
      assert.ok(run(`G.wave===${first+2} && !DeepDream.isActive() && DreamSound._ambientDepth===0 &&
        DreamDiary.getEntries('deep').length===2 && paid===1`),label+' exits once on the correct wave');
      run('newGame(loadSave(1));newGame()');
      assert.ok(run("!DeepDream.isActive() && $('deepBanner').style.display==='none' && DreamSound._ambientDepth===0"),label+' fresh run');
      g.advance(5000);
      assert.deepEqual(g.errors,[],label);
      count++;
    }
  }
}

const g=fixture('combat','unlimited'),run=s=>g.run(s);
run('for(let n=0;n<126;n++)clearWave()');
const rate=run('DreamDiary.getCompletionRate()');
const ids=run("JSON.stringify(DreamDiary.getEntries('deep').map(e=>e.id))");
const recent=run('JSON.stringify(DreamDiary._entries.slice(-60).map(e=>e.id))');
assert.equal(JSON.parse(ids).length,6);
for(let i=0;i<3;i++) {
  run('newGame(loadSave());saveGame()');
  assert.equal(run('DreamDiary.getCompletionRate()'),rate,'a late save must not erase completed deep levels');
  assert.equal(run("JSON.stringify(DreamDiary.getEntries('deep').map(e=>e.id))"),ids);
  assert.equal(run('JSON.stringify(DreamDiary._entries.slice(-60).map(e=>e.id))'),recent);
  assert.equal(run('DreamDiary._entries.length'),66,'bounded: 60 recent + 6 distinct milestones');
}
// A v7 save already truncated by the old build has no proof of lost entries.
// Never invent milestones, change real completion, or issue a retroactive reward.
run(`const truncated=loadSave();truncated.dream.diary=truncated.dream.diary.slice(-60);
  newGame(truncated);saveGame(1);newGame(loadSave(1));`);
assert.equal(run("DreamDiary.getEntries('deep').length"),0);
assert.equal(run("DreamDiary.getCompletionRate()"),rate-15);
assert.deepEqual(g.errors,[]);
console.log(count+' deep dream resume paths passed; W126 keeps all milestones, 60 recent notes and '+rate+'% completion.');
