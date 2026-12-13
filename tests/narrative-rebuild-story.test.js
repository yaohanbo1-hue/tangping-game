// No player storage, network, wall-clock waits or combat shortcuts outside this VM.
// The route matrix drives authored nodes, not a claim to have played 32 campaigns.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createGame } = require('./runtime');
const plain = value => JSON.parse(JSON.stringify(value));
const initial = createGame(61);
const d = plain(initial.run(`({
  arcs: STORY_ARCS, scenes: WAVE_STORY, slots: STORY_VIDEO_SLOTS,
  endings: STORY_ENDINGS, cast: STORY_CHARACTERS,
  fragments: DREAM_FRAGMENTS, mercy: MERCY_ENCOUNTERS, melodies: SOUND_MELODIES,
  bosses: BOSS_DIALOG, wall: FOURTH_WALL_EVENTS,
})`));
const cues = {
  wake_0307: 1, bedside_fourth: 6, first_return: 11, ledger_reversed: 13,
  mirror_bed: 32, missing_seven: 19, lamp_returns: 48, looping_hallway: 26,
  unfinished_message: 52, truth_wave55: 55, morning_door: 60, rain_after: null,
};
const byWave = w => d.scenes.find(s => s.wave === w);
const mainWaves = [1,2,3,5,6,8,10,11,13,14,15,16,18,19,20,21,22,23,25,26,27,28,29,30,32,34,35,38,40,42,45,48,50,52,55,58,60];
const keys = Object.keys(cues);
const routeLabels = ['trust', 'listen'], replyLabels = ['heard', 'gratitude'];
const expectedIDs = routeLabels.flatMap(r => replyLabels.map(p => r + '_' + p));
assert.deepEqual(d.scenes.map(s => s.wave),mainWaves,'do not move existing wave save keys');
assert.deepEqual(Object.keys(d.slots),keys,'film numbering is declaration order, NOT wave order');
assert.deepEqual(d.endings.map(e => e.id).sort(),expectedIDs.sort());
assert.equal(new Set(d.endings.map(e => e.text)).size,4);
assert.equal(new Set(d.endings.map(e => e.title)).size,4);
assert.equal(new Set(Object.values(d.slots).map(s => s.video)).size,12);
assert.equal(d.scenes.filter(s => s.sceneId).length,11);
assert.equal(d.scenes.filter(s => s.choices).length,29);
assert.equal(d.scenes.flatMap(s => s.choices || []).filter(c => c.followup).length,56);
assert.equal(d.fragments.length,30);
assert.equal(d.mercy.length,8);
assert.equal(d.melodies.length,6);
assert.equal(d.wall.length,12);
assert.equal(Object.keys(d.bosses).length,5);
assert.deepEqual(d.fragments.map(f => f.id),Array.from({ length:30 },(_,i) => 'frag_' + (i+1)));
assert.deepEqual(d.melodies.map(m => m.id),Array.from({ length:6 },(_,i) => 'melody_' + (i+1)));
for (const [id, wave] of Object.entries(cues)) {
  const slot = d.slots[id];
  assert.deepEqual(d.scenes.filter(s => s.sceneId === id).map(s => s.wave),wave ? [wave] : [],id);
  assert.ok(slot.video && !slot.poster && slot.fallback === 'dialogue', id + ': text fallback, no old poster');
  if (process.argv.includes('--films')) {
    const file = 'assets/story-original/' + String(keys.indexOf(id)+1).padStart(2,'0') + '-' + id + '.mp4';
    assert.equal(slot.video,file);
    assert.ok(fs.statSync(path.join(__dirname,'..',file)).size > 0);
  }
}
for (const s of d.scenes) {
  assert.ok(s.text.trim() && Object.values(d.cast).some(p => p.name === s.speaker));
  assert.equal(d.arcs.filter(a => a.waves[0] <= s.wave && s.wave <= a.waves[1]).length,1);
  if (!s.choices) continue;
  assert.equal(s.choices.length,2);
  assert.notEqual(s.choices[0].text,s.choices[1].text);
  assert.notEqual(s.choices[0].effect,s.choices[1].effect);
  if (s.wave !== 60) assert.notEqual(s.choices[0].followup,s.choices[1].followup);
  for (const [i,c] of s.choices.entries()) {
    assert.ok(c.text.trim() && c.effect.trim() && (s.wave === 60 || c.followup.trim()));
    assert.equal(c.storyRoute,s.wave === 55 ? routeLabels[i] : undefined);
    assert.equal(c.endingReply,s.wave === 60 ? replyLabels[i] : undefined);
    assert.ok(Object.keys(c).every(k => ['text','effect','followup','storyRoute','endingReply'].includes(k)));
    assert.doesNotMatch([c.text,c.effect,c.followup].join(' '),/[<>+%]|金币|奖励|解锁|获得|好感度|伤害|灵魂|__mercy_/);
  }
}
for (const entry of [...d.melodies,...d.mercy]) {
  for (const k of ['reward','rewardSpec','unlock','unlockText']) assert.ok(!(k in entry));
}
// Text anchors only: the reasoning joining them is reviewed in the companion
// continuity matrix. No extra puzzle, sound, film, boss or item is an input here.
for (const [wave, terms] of [
  [1,['03:07','嗒']], [3,['录','空着一格']], [5,['第四圈','蓝痕','明早，别等我']],
  [6,['暗号','第四声']], [19,['03:07','03:14','手表','七分钟']],
  [26,['右下角','同一扇门']], [38,['闹钟']], [40,['一脚蹬']],
  [42,['电池','枕边','外壳']], [45,['呼吸']], [52,['06:59','六分五十九秒']],
  [55,['等天亮啊','07:00','03:14','03:07','七分钟','三下敲门','画张床','你的名字','睡在床上']],
  [58,['等天亮啊','一起吃早饭','停止键','天亮','昨夜的录音','蓝粉笔灰','是你']],
  [60,['敲了一下','今天早上']],
]) for (const term of terms) assert.ok(byWave(wave).text.includes(term),'missing main-only anchor at W'+wave+': '+term);
for (const f of d.fragments.filter(f => [3,4,7,12,19,21,23,26,28,29].includes(+f.id.slice(5))))
  assert.equal(f.revealWave,55,'mask before acknowledgement: '+f.id);
assert.deepEqual(initial.errors,[]);
console.log('Content: 37 main scenes, 29 pairs / 56 delayed echoes, 12 cues, 4 endings; narrative anchors present.');
if (process.argv.includes('--content-only')) process.exit(0);

function fixture() {
  const g = createGame(245);
  g.run(`newGame(); G.experience='story'; StoryFlow.setPlayback(true); paused=false;
    globalThis.atWave = n => WAVE_STORY.find(s => s.wave===n);
    globalThis.combatSnapshot = () => {
      const {storyState,...world} = G;
      const {storySeen,...progress} = META;
      return JSON.stringify([world,progress,NPCGuardians.getRecruited(),DreamSound._triggeredMelodies]);
    };`);
  return g;
}
const seen = new Set(), echoes = new Set();
let cases = 0;
for (const route of [0,1]) for (const reply of [0,1]) for (let mask=0;mask<8;mask++) {
  const g = fixture(), run = code => g.run(code);
  let lastEcho = '';
  for (const s of d.scenes) {
    const w = s.wave, label = [route,reply,mask,w].join('/');
    const option = w===55 ? route : w===60 ? reply : (route+reply*w)%2;
    const before = run('G.wave='+w+'; globalThis.node=atWave(G.wave); combatSnapshot()');
    assert.equal(run('StoryFlow.begin(node)'),true,'enter '+label);
    assert.equal(run('StoryFlow.begin(node)'),false,'repeat enter '+label);
    assert.equal(run('StoryFlow.echo(node)'),lastEcho,'immediate predecessor only '+label);
    assert.equal(run("StoryFlow.echo({wave:G.wave,speaker:'旁白',text:'另一页。'})"),'','no echo on side dialogue');
    const bit = [5,19,52].indexOf(w);
    const inspect = bit>=0 && !!(mask & (1<<bit));
    if (inspect) {
      run('StoryProps.move(node, StoryProps.defs[G.wave].target)');
      if (w===52) {
        assert.equal(run('StoryProps.get(node).done'),false,'seeking alone is not listening');
        run('StoryProps.move(node,419,true)');
      }
      assert.equal(run('StoryProps.get(node).done'),true,'optional prop '+label);
    }
    lastEcho = '';
    if (s.choices) {
      assert.equal(run('StoryFlow.settle(node,node.choices['+option+'],"manual")'),true);
      assert.equal(run('StoryFlow.settle(node,node.choices['+(1-option)+'],"manual")'),false,'first answer wins');
      assert.equal(run('StoryFlow.answerAt(G.wave)===node.choices['+option+']'),true);
      seen.add(w+':'+option);
      if (w!==60) {
        lastEcho = [inspect && run('StoryProps.defs[G.wave].after'),s.choices[option].followup].filter(Boolean).join(' ');
        echoes.add(s.choices[option].followup);
      }
    } else run('StoryFlow.acknowledge(node)');
    assert.notEqual(run('G.storyState.events[StoryFlow.key(node)].status'),'pending','no lingering prompt '+label);
    assert.equal(run('combatSnapshot()'),before,'no change to world, inventory, affection or buffs at '+label);
    assert.equal(run('StoryFlow.endingEligible()'),w===60,'both acknowledgements required');
    assert.equal(run('StoryKnowledge.canReveal(55)'),w>=55,'no premature reveal');
  }
  assert.equal(run('META.storySeen.length'),37);
  assert.equal(run('Object.keys(G.storyState.props).length'),[1,2,4].filter(b => b&mask).length);
  assert.equal(run('META.endingIds.length'),0,'final choice alone never claims victory');
  assert.equal(run('META.fragments.length'),0,'no fragment needed');
  assert.equal(g.videos,0,'route reached without mounting any clip');
  const id = routeLabels[route]+'_'+replyLabels[reply];
  run('gameWin(); gameWin();');
  assert.deepEqual(plain(run('META.endingIds')),[id]);
  assert.equal(run('META.runHistory.length'),1);
  const html = run('document.getElementById("overlay").innerHTML');
  for (const e of d.endings) {
    assert.equal(html.includes("结局档案 · "+e.title+"<"),e.id===id,'proper epilogue title');
    assert.equal(html.includes(e.text),e.id===id,'proper epilogue text');
  }
  assert.deepEqual(g.errors,[]);
  cases++;
}
assert.equal(seen.size,58);
assert.equal(echoes.size,56);
console.log('Routes: '+cases+' scripted traversals = 4 endings × 8 prop subsets (including all skipped); all 58 answers and 56 followups.');

// Use real delayed start, save/load, same-wave replay, text completion and result
// handlers. Filter by authored node identity: a quest or boss is NOT a W55/60 cue.
let restarts = 0;
for (const w of [55,60]) for (const stage of ['before','pending','answered']) for (const option of [0,1]) {
  const g=fixture(), run=code=>g.run(code), label='W'+w+'/'+stage+'/'+option;
  if (w===60) run(`G.wave=55; StoryFlow.settle(atWave(55),atWave(55).choices[1],'manual')`);
  run(`globalThis.entries=0;
    const originalBegin=StoryFlow.begin;
    StoryFlow.begin=function(data, ...args) {
      const shown=originalBegin.call(this,data, ...args);
      if(shown && data===atWave(${w})) entries++;
      return shown;
    };
    G.wave=${w-1};startWave()`);
  g.advance(stage==='before'?300:965);
  assert.equal(run('entries'),stage==='before'?0:1,label);
  if (stage==='answered') {
    run(`document.getElementById('storyText').onclick();_applyStoryChoice(currentStory.choices[${option}],currentStory)`);
  }
  assert.equal(run('StoryKnowledge.canReveal('+w+')'),stage==='answered');
  assert.ok(run('saveGame(1)'));
  run('newGame(loadSave(1)); entries=0');
  assert.ok(run('G.resumeWave && G.state==="build" && G.wave==='+w),'restart same wave '+label);
  assert.equal(run('StoryKnowledge.canReveal('+w+')'),stage==='answered');
  assert.equal(run('StoryFlow.answerAt('+w+')!==null'),stage==='answered','no invented answer');
  run('Cmd.skipPrep()');
  g.advance(799);
  assert.equal(run('entries'),0,'old timer cannot intrude '+label);
  g.advance(1);
  assert.equal(run('entries'),stage==='answered'?0:1,'one normal cue at 800 ms '+label);
  if (stage!=='answered') {
    assert.equal(run('currentStory===atWave('+w+') && paused'),true,label);
    assert.equal(run('StoryKnowledge.canReveal('+w+')'),false,'opening is not acknowledgement');
    run(`document.getElementById('storyText').onclick();_applyStoryChoice(currentStory.choices[${option}],currentStory)`);
  }
  g.advance(2600);
  assert.equal(run('entries'),stage==='answered'?0:1,'never duplicate a re-presented cue');
  assert.equal(run('StoryFlow.answerAt('+w+')===atWave('+w+').choices['+option+']'),true,label);
  assert.equal(run('META.storySeen.filter(v=>v==='+w+').length'),1,label);
  assert.equal(run('StoryFlow.endingEligible()'),w===60);
  assert.ok(run('saveGame(1)'));
  run('newGame(loadSave(1)); entries=0; Cmd.skipPrep()');
  g.advance(3100);
  assert.equal(run('entries'),0,'a second reload must not re-open '+label);
  assert.equal(run('StoryFlow.answerAt('+w+')===atWave('+w+').choices['+option+']'),true,label);
  if (w===60) {
    assert.equal(run('StoryFlow.answerAt(55).storyRoute'),'listen');
    run('gameWin()');
    assert.deepEqual(plain(run('META.endingIds')),['listen_'+replyLabels[option]],label);
  }
  assert.deepEqual(g.errors,[]);
  restarts++;
}
console.log('Saves: '+restarts+' W55/W60 cases × two reloads; pre-cue, pending and accepted both branches.');

// A preview save kept markers in fate.notes rather than the choice index.
// Validate reading those markers, but never create them in a new run.
for (const route of routeLabels) for (const reply of replyLabels) {
  const g=fixture();
  g.run(`G.wave=60; G.state='wave';
    G.storyState={events:{'wave:55':{wave:55,status:'settled',method:'manual'},'wave:60':{wave:60,status:'settled',method:'manual'}}};
    G.fate.notes=['__story_route__:${route}','__story_ending_reply__:${reply}'];
    saveGame(1);newGame(loadSave(1));Cmd.skipPrep()`);
  g.advance(2800);
  assert.ok(g.run('!currentStory || currentStory!==atWave(60)'));
  g.run('gameWin()');
  assert.deepEqual(plain(g.run('META.endingIds')),[route+'_'+reply]);
  assert.deepEqual(g.errors,[]);
}
for (const mode of ['limited','unlimited']) for (const [experience,playback] of [
  ['combat',true],['combat',false],['story',false],
]) {
  const g=fixture();
  g.run(`G.mode='${mode}'; G.experience='${experience}'; StoryFlow.setPlayback(${playback});
    for (const node of WAVE_STORY) { G.wave=node.wave; showStoryDialog(node); }
    for (const evt of FOURTH_WALL_EVENTS) FourthWall.checkWave(evt.wave);`);
  g.advance(6600);
  assert.ok(g.run('!paused && !currentStory && !storyQueue.length && !META.storySeen.length && !META.endingIds.length'));
  assert.ok(g.run('!StoryFlow.answerAt(55) && !StoryFlow.answerAt(60) && !StoryFlow.endingEligible()'));
  assert.equal(g.videos,0);
  assert.deepEqual(g.errors,[]);
}
for (const skip of [[55],[60],[55,60]]) {
  const g=fixture();
  g.run(`for (const wave of [55,60]) {
    G.wave=wave; const scene=atWave(wave);
    if (${JSON.stringify(skip)}.includes(wave)) StoryFlow.skip(scene);
    else StoryFlow.settle(scene,scene.choices[0],'manual');
  }
  gameWin()`);
  assert.equal(g.run('META.endingIds.length'),0,'no fabricated selected ending');
  assert.equal(g.videos,0,'no rain_after when a required answer is skipped');
  assert.deepEqual(g.errors,[]);
}
console.log('Compatibility: 4 earlier marker pairs, 6 silent-mode cases, 3 skipped-answer combinations.');

// Non-choice scenes also carry indispensable information, notably the W58
// distinction between the recorder and live voices. Being on screen, even in
// a replay of a previously-read chapter, is not pressing Continue in THIS run.
let textRestarts = 0;
for (const {wave:w} of d.scenes.filter(s=>!s.choices)) {
  for (const readInPriorRun of [false,true]) for (const state of ['typing','continued','disabled','skipped']) {
    const g=fixture(), run=code=>g.run(code);
    const label='W'+w+'/'+(readInPriorRun?'replay':'first')+'/'+state;
    run(`META.storySeen=${readInPriorRun?'['+w+']':'[]'};G.wave=${w-1};startWave();`);
    g.advance(950);
    assert.equal(run('currentStory===atWave('+w+') && storyTyping && paused'),true,label);
    if (state==='continued') run("document.getElementById('storyText').onclick();document.getElementById('storyNext').onclick()");
    if (state==='disabled') run('StoryFlow.setPlayback(false)');
    if (state==='skipped') run("document.getElementById('storySkip').onclick()");
    assert.equal(run('G.storyState.events["wave:"+G.wave].status'),{typing:'pending',continued:'shown',disabled:'skipped',skipped:'skipped'}[state],label);
    assert.ok(run('saveGame(1)'));
    run('newGame(loadSave(1));StoryFlow.setPlayback(true);Cmd.skipPrep()');
    g.advance(1000);
    assert.equal(run('currentStory===atWave('+w+')'),state==='typing','resume unread text once: '+label);
    assert.equal(run('META.storySeen.includes('+w+')'),readInPriorRun||state==='continued',label);
    if (state==='typing') {
      run("document.getElementById('storyText').onclick();document.getElementById('storyNext').onclick()");
      assert.ok(run('saveGame(1)'));
      run('newGame(loadSave(1));Cmd.skipPrep()');
      g.advance(1050);
      assert.equal(run('currentStory===atWave('+w+')'),false,'no repeat after Continue: '+label);
      assert.equal(run('META.storySeen.filter(n=>n==='+w+').length'),1,label);
    }
    assert.deepEqual(g.errors,[]);
    textRestarts++;
  }
}
console.log('No-choice saves: '+textRestarts+' cases = 8 non-choice scenes × 4 interruption points × fresh/replay.');

// Compatibility and end-of-run boundaries. Old 'shown' records do not have a
// per-run read receipt, so avoid replaying them or inventing a decision.
{
  const g=fixture();
  g.run(`G.wave=58;G.state='wave';G.storyState={events:{'wave:58':{wave:58,status:'shown'}}};
    saveGame(1);newGame(loadSave(1));Cmd.skipPrep()`);
  g.advance(1200);
  assert.equal(g.run('currentStory===atWave(58)'),false);
  assert.equal(g.run('StoryFlow.answerAt(58)'),null);
  assert.deepEqual(g.errors,[]);
}
for (const mode of ['limited','unlimited']) for (const on of [true,false]) {
  const g=fixture();
  g.run(`G.mode='${mode}'; for (const w of [55,60]) {
    G.wave=w;const s=atWave(w);StoryFlow.settle(s,s.choices[0],'manual');
  }
  StoryFlow.setPlayback(${on});gameWin();`);
  const finite=mode==='limited';
  assert.equal(g.run('G.state'),finite?'win':'build');
  assert.deepEqual(plain(g.run('META.endingIds')),finite?['trust_heard']:[]);
  assert.equal(g.videos,finite&&on?1:0,'no clip when playback is disabled at victory or endless continues');
  assert.deepEqual(g.errors,[]);
}
console.log('Boundaries: previous shown record retained; finite/endless × playback after both manual answers.');
