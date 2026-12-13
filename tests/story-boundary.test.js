// Test the real wave, dialogue, save and final timers independent of rendering.
// Artificial boss kills shorten the queue; see also the native browser flows.
const assert=require('node:assert/strict'),{createGame}=require('./runtime');
const plain=v=>JSON.parse(JSON.stringify(v));
let checks=0,transitions=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};
const yes=(a,m)=>{assert.ok(a,m);checks++;};
function gameAt(wave,mode='limited',held=false) {
  const g=createGame(517);
  // Already-completed quests isolate each main scene. The existing final-wave
  // regression separately covers a late quest behind an already-settled W60.
  g.run(`newGame();G.experience='story';StoryFlow.setPlayback(true);G.mode='${mode}';
    QuestSystem._s.idx=QUEST_CHAPTERS.length-1; QuestSystem._ch('q6').done=true; QuestSystem._s.finished=true;
    const route=WAVE_STORY.find(s=>s.wave===55);G.wave=55;StoryFlow.settle(route,route.choices[0],'manual');
    paused=${held};G.wave=${wave}-1;startWave();
    globalThis.finishBoss=()=>{G.spawnQueue=[];G.bossQueue=[];killEnemy(spawnEnemy('final',G.wave,1));G.enemies=[]};
    globalThis.pickReply=i=>{$('storyText').onclick();_applyStoryChoice(currentStory.choices[i],currentStory)};
    globalThis.continueClick=()=>{$('storyNext').onclick()};globalThis.skipClick=()=>{$('storySkip').onclick()};`);
  return g;
}
const economy=g=>g.run('JSON.stringify([G.gold,G.souls,G.power,G.waveSpentGold,G.waveSpentSouls,G.stats,G.fate,G.bed,G.doors,G.prize,G.skills,G.ach,G.lastReward,META.gold,META.inv,META.pity])');
const settled=(g,mode,answer,label)=>{
  g.advance(3000);
  yes(g.run("!currentStory&&!storyQueue.length&&!G.finalTransition&&$('storyDialog').style.display==='none'"),label+' no delayed prompt or stale queue');
  const earned=economy(g);
  if(mode==='limited'){
    eq(plain(g.run('[G.state,G.over,G.wave,META.runs,META.runHistory.length,META.endingIds]')),
      ['win',true,60,1,1,Number.isInteger(answer)?[answer?'trust_gratitude':'trust_heard']:[]],label+' exactly one win; only manual endings');
    g.run('gameWin();gameOver();resolveFinalWave();Cmd.skipPrep()');g.advance(5000);
    eq(economy(g),earned,label+' timer, double-click or stale death cannot pay twice');
    eq(g.run('META.runs'),1,label+' one history');
  }else{
    eq(plain(g.run('[G.state,G.over,G.wave,G.cleared,META.runs,loadSave(0).run.wave,loadSave(0).run.prepTimer]')),['build',false,60,1,0,60,25],label+' no finite result');
    g.run('Cmd.skipPrep();gameWin();');g.advance(2400);
    eq(plain(g.run('[G.state,G.over,G.wave,G.cleared,META.runs]')),['wave',false,61,1,0],label+' next wave once');
  }
  eq(g.errors,[],label);
  transitions++;
  return earned;
};
for(const mode of ['limited','unlimited'])for(const held of [false,true])for(const at of ['early','queued','visible','afterIntro','result','answered']){
  let baseline;
  for(const answer of at==='result'||at==='answered'?[0,1]:[0,1,'skip','off']){
    const label=[mode,held,at,answer].join('/'),g=gameAt(60,mode,held),r=code=>g.run(code);
    if(at==='queued')r("showStoryDialog({wave:60,speaker:'旁白',text:'前一句。'})");
    if(at!=='early'&&at!=='queued')g.advance(850);
    if(at==='visible')r("$('storyText').onclick()");
    if(at==='afterIntro')g.advance(1300);
    if(at==='result'||at==='answered')r('pickReply('+answer+')');
    if(at==='answered')r('continueClick()');
    r('finishBoss()');g.advance(950);
    if(at!=='answered'){
      yes(r("G.state==='wave'&&!G.over&&G.finalTransition?.ready&&!META.runs&&paused"),label+' real-time final timer respects reading');
      if(at==='queued'){
        yes(r("currentStory.text==='前一句。'&&storyQueue[0].wave===60"),'nonblocking line never displaces the final question');
        r('skipClick()');
      }
      yes(r('currentStory===WAVE_STORY.at(-1)'),label+' final before win');
      if(answer==='skip')r('skipClick()');
      else if(answer==='off')r('StoryFlow.setPlayback(false)');
      else{
        if(at!=='result')r('pickReply('+answer+')');
        if(at==='result'&&answer)g.advance(4800); else r('continueClick()');
      }
      eq(r('StoryFlow.playback'),answer!=='off','individual skip is not a setting');
    }
    const after=settled(g,mode,answer,label);
    eq(r('paused'),held,label+' restores the original pause owner');
    if(baseline)eq(after,baseline,label+' no combat/economy difference');else baseline=after;
  }
}
for(const at of ['early','visible']) {
  let baseline;
  for(const answer of [0,1,'skip']){
    const g=gameAt(60);
    if(at==='visible')g.advance(920);
    g.run('finishBoss();G.bed.hp=0;gameOver()');g.advance(1200);
    yes(g.run('!!currentStory&&!G.over&&paused'),'late curse cannot steal the final dialogue');
    g.run(answer==='skip'?'skipClick()':'pickReply('+answer+');continueClick()');
    const outcome=settled(g,'limited',answer,'late curse '+at);
    if(baseline)eq(outcome,baseline,'death branch must not create a different clear reward');else baseline=outcome;
  }
}
for(const path of ['new','load','load-replied','load-skip','load-disabled']){
  const g=gameAt(60),r=code=>g.run(code);
  r('finishBoss()');g.advance(950);
  r("globalThis.staleSkip=$('storySkip').onclick;globalThis.staleText=$('storyText').onclick");
  if(path==='load-replied')r('pickReply(1)');
  if(path==='load-skip')r('skipClick()');
  if(path==='load-disabled')r('StoryFlow.setPlayback(false)');
  r(path==='new'?'newGame()':'saveGame(1);newGame(loadSave(1));StoryFlow.setPlayback(true);Cmd.skipPrep();');
  g.advance(1200);r('staleSkip();staleText()');
  yes(r('!G.over&&!G.finalTransition&&!META.runs&&!META.runHistory.length'),path+' stale run cannot win the new game');
  if(path==='new')yes(r('!currentStory&&G.wave===0'),'no leaked dialog');
  else {
    eq(r('!!currentStory'),path==='load',path+' only an unanswered question reopens');
    if(path==='load')r('pickReply(1);continueClick()');
    r('finishBoss()');
    settled(g,'limited',path==='load'||path==='load-replied'?1:'skip',path);
  }
  eq(g.errors,[],path);
}
// With and without an already-read global entry: this run owns the decision.
for(const wave of [13,18,22,26,29,34,45,58])for(const path of ['during','continue','skip','disable'])for(const replay of [false,true]){
  const g=gameAt(wave),r=code=>g.run(code);
  if(replay)r('META.storySeen=['+wave+']');
  g.advance(900);
  yes(r('paused&&currentStory?.wave==='+wave+'&&!currentStory.choices?.length'),'unanswered main narration holds its own pause');
  if(path==='continue')r("$('storyText').onclick();continueClick()");
  if(path==='skip')r('skipClick()');
  if(path==='disable')r('StoryFlow.setPlayback(false)');
  r('saveGame(1);newGame(loadSave(1));StoryFlow.setPlayback(true);Cmd.skipPrep()');
  g.advance(930);
  eq(r('!!currentStory'),path==='during','W'+wave+' '+path+' restores exactly what was interrupted');
  eq(r('META.storySeen.includes('+wave+')'),replay||path==='continue','skip is not a read mark');
  eq(g.errors,[]);
}
for(const held of [false,true]){
  const g=createGame(701);
  g.run(`newGame();G.wave=5;paused=${held};G.experience='story';
    showStoryDialog(WAVE_STORY.find(s=>s.wave===5));showStoryDialog(WAVE_STORY.find(s=>s.wave===6));
    const firstSkip=$('storySkip').onclick;firstSkip();firstSkip();`);
  yes(g.run('paused&&currentStory?.wave===6&&StoryFlow.playback&&!StoryFlow.answerAt(5)'),'skip advances one scene only, stale click cannot answer the next');
  g.run("$('storyText').onclick();_applyStoryChoice(currentStory.choices[0],currentStory);$('storyNext').onclick()");
  eq(g.run('paused'),held,'restores the preexisting pause');
  yes(g.run('!!StoryFlow.answerAt(6)&&!currentStory'),'subsequent choice still works');
  eq(g.errors,[]);
}
console.log(JSON.stringify({suite:'story-boundary',checks,transitions}));
