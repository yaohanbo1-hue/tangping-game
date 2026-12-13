// An acceptance hook is delayed 2.5 seconds; completion has three more
// presentation callbacks. None may act on a different run or a results screen.
const assert=require('node:assert/strict');
const {createGame}=require('./runtime');
for(const phase of ['accepted','completed'])for(const interrupt of ['none','new','reload','over']) {
  const g=createGame(104);
  g.run(`newGame();G.experience='story';G.wave=14;paused=false;
    const calls=[];showActCard=()=>calls.push('card');
    showStoryDialog=data=>calls.push(data===QUEST_CHAPTERS[0].hook?'hook':data===QUEST_CHAPTERS.at(-1).done?'done':'outro');
    if('${phase}'==='accepted')QuestSystem.onWaveStart(14);
    else {
      QuestSystem._s.idx=QUEST_CHAPTERS.length-1;
      const {def,prog}=QuestSystem.getActive();
      QuestSystem._complete(def,prog);
    }
    calls.length=0;
    if('${interrupt}'==='new')newGame();
    if('${interrupt}'==='reload'){saveGame(1);newGame(loadSave(1));}
    if('${interrupt}'==='over')G.over=true;
  `);
  g.advance(860);
  // Reload rebuilds the unshown lines from authored IDs at 850 ms. The old
  // card (700 ms) and dialogue timers (2400/2500/6000 ms) must remain dead.
  const restored=interrupt==='reload'?(phase==='accepted'?['hook']:['done','outro']):[];
  assert.deepEqual(Array.from(g.run('calls')),interrupt==='none'&&phase==='completed'?['card']:restored,phase+' / '+interrupt+' at 860 ms');
  g.advance(6500-860);
  const expected=interrupt==='none'?(phase==='accepted'?['hook']:['card','done','outro']):restored;
  assert.deepEqual(Array.from(g.run('calls')),expected,phase+' / '+interrupt);
  assert.deepEqual(g.errors,[]);
}
console.log('Quest presentation callbacks stayed in their originating, live run.');

// Actual data, not callback spies: auto/manual saves in the gap between the
// objective and its cue, while reading, after a reply, and while skipping.
let restoredCases=0;
for(let i=0;i<6;i++)for(const phase of ['hook','done'])for(const stage of [
  'before','typing','manual','skip','disabled','combat',
]){
  const g=createGame(812), run=code=>g.run(code),label='q'+(i+1)+'/'+phase+'/'+stage;
  const accepted=phase==='hook',silent=stage==='disabled'||stage==='combat';
  run(`newGame();paused=false;G.experience='${stage==='combat'?'combat':'story'}';StoryFlow.setPlayback(true);
    const q=QUEST_CHAPTERS[${i}], cue=q.${phase};G.wave=q.unlockWave;G.state='wave';
    for(const pre of QUEST_CHAPTERS.slice(0,${i})) QuestSystem._ch(pre.id).done=true;
    QuestSystem._s.idx=${accepted?i-1:i};
    if('${phase}'==='hook') QuestSystem.onWaveStart(G.wave);
    else{
      const mob={type:q.enemy,boss:q.enemy==='boss',def:{},x:12,y:16};
      for(let n=0;n<4*q.need;n++)QuestSystem.onEnemyKilled(mob);
      endWave(); // normal automatic save, before the 700/2400 ms cues
    }
    globalThis.answer=()=>{$('storyText').onclick(); if(currentStory.choices)_applyStoryChoice(currentStory.choices[1],currentStory); $('storyNext').onclick()};
    globalThis.queue=()=>[currentStory,...storyQueue].filter(Boolean).map(s=>StoryFlow.key(s));
    globalThis.economy=()=>JSON.stringify([G.gold,G.power,G.souls,G.fate,G.stats,G.ach,G.quest,META.gold,Array.from(DreamFragments._collected)]);`);
  if(stage==='disabled')run('StoryFlow.setPlayback(false);StoryFlow.setPlayback(true)');
  if(['typing','manual','skip'].includes(stage)){
    g.advance(2550); assert.ok(run('currentStory===cue && paused'),label);
    if(stage==='manual')run('answer()');
    if(stage==='skip')run("$('storySkip').onclick()");
  }
  const slot=!accepted&&stage==='before'?0:1;
  if(slot)assert.ok(run('saveGame(1)'),label);
  run('newGame(loadSave('+slot+'));paused=false;globalThis.before=economy()');
  g.advance(845); assert.deepEqual(Array.from(run('queue()')),[],label+' no old act card or prompt');
  g.advance(5);
  const expected=stage==='before'||stage==='typing'?['quest:q'+(i+1)+':'+phase]:[];
  if(i===5&&!accepted&&!silent)expected.push('quest:q6:outro');
  assert.deepEqual(Array.from(run('queue()')),expected,label+' only pending, in order');
  run('while(currentStory) answer()');
  assert.equal(run('paused'),false,label+' no lingering reading pause');
  assert.equal(run('economy()===before'),true,label+' no payout from recovery or replies');
  assert.ok(run('saveGame(1)'));run('newGame(loadSave(1))');g.advance(6700);
  assert.deepEqual(Array.from(run('queue()')),[],label+' no stale timers or duplicate prompts');
  assert.equal(run('economy()===before'),true,label+' no second payout');
  assert.deepEqual(g.errors,[],label);restoredCases++;
}
// Older saves never queued the card. Do not infer unread text from completed
// objective flags, even when those flags include the last chapter.
{
  const g=createGame(32);
  g.run(`newGame();G.wave=55;G.quest.idx=5;G.quest.finished=true;QuestSystem._ch('q6').done=true;
    const data=SaveSystem.capture();delete data.run.storyState;newGame(data)`);
  g.advance(6600);
  assert.ok(g.run('!currentStory && !storyQueue.length'));
  assert.deepEqual(g.errors,[]);
}
console.log('Restored '+restoredCases+' quest cue states, including real autosaves; no stale or duplicated rewards.');
