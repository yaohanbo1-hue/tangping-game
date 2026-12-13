// Use live game systems, not a list of forbidden words. Compare mechanics,
// progression and inventory before and after every answer and optional action.
const assert = require('node:assert/strict');
const {createGame} = require('./runtime');
let checked = 0, replies = 0, encounters = 0, melodies = 0;
const ok = (v,msg) => { assert.ok(v,msg); checked++; };
const eq = (actual,expect,msg) => { assert.deepEqual(actual,expect,msg); checked++; };
const plain = value => JSON.parse(JSON.stringify(value));
const projection = `globalThis.mechanics = () => JSON.stringify({
  money:[G.gold,G.power,G.souls,G.waveStartGold,G.waveStartSouls,G.waveSpentGold,G.waveSpentSouls],
  fate:[G.fate,G.fateWave,G.melodyBuff,G.affection,G.buff,G.tech,G.skills,G.reviveLeft,G.challenge],
  board:[G.buildings,G.doors,G.bed,G.spawnQueue,G.bossQueue,G.effects,G.enemies,G.grow,G.event,G.track],
  inventory:[G.runeBag,G.waveRuneIds,G.prize,G.lot,G.ach,G.stats,G.quest,G.bossStageRewards],
  enemies:[G.diffKey,G.experience,G.trialId,G.mode,G.state,G.wave,G.waveTime,G.rebuilds,G.lastReward],
  dream:[NPCGuardians.getRecruited(),DeepDream.getCurrentLevel(),Array.from(DreamFragments._collected)],
  account:[META.gold,META.pity,META.inv,META.equipped,META.runs,META.best,META.trialsCleared,META.fragments,META.endingIds]
});`;
function fresh(seed=7301) {
  const game=createGame(seed);
  game.run(`newGame();paused=false;G.experience='story';StoryFlow.setPlayback(true);
    G.gold=4123;G.power=100;G.souls=500;G.skills.freeze=28;
    tryBuild('turret',0,0);G.buildings[0].hp=18;G.bed.hp=111;G.doors[0].hp=123;
    G.enemies=[{type:'phantom',hp:11,maxHp:100,dmg:20,dead:false,lane:0}];
    G.effects=[{type:'curse',life:3}];G.buff.overclock=0;
    G.spawnQueue=['grunt',{type:'phantom',lane:2}];G.bossQueue=['lord'];
    ${projection}`);
  return game;
}
const game=fresh();
const run=code=>game.run(code);
run(`globalThis.allDialogs = [...WAVE_STORY,...QUEST_CHAPTERS.flatMap(q=>[q.hook,q.done]),
   {storyId:'inert',speaker:'林小夏',text:'兼容性样本',choices:[
    {text:'旧版文字',effect:'获得 9000 金币，获得 500 灵魂，获得 600 电量，全属性 +15%，床铺回满，所有建筑免费升级，触发深层梦境，获得传说碎片，守梦者·艾拉驻守'}]}];
  globalThis.originalRandom = Math.random;Math.random=()=>{throw new Error('story consumed gameplay RNG')};`);
for(let i=0;i<run('allDialogs.length');i++){
  const count=run(`allDialogs[${i}].choices?.length||0`);
  for(let j=-1;j<count;j++){
    const scene=`allDialogs[${i}]`;
    run(`G.wave=${scene}.wave||11;G.storyState=StoryFlow.blank();`);
    const before=run('mechanics()');
    if(j<0)run(`StoryFlow.skip(${scene});StoryFlow.skip(${scene});`);
    else{
      run(`showStoryDialog(${scene});$('storyText').onclick();`);
      ok(run(`paused&&currentStory===${scene}`),'choice must own the pause');
      if([5,19,52].includes(run(scene+'.wave'))){
        const v=run(`StoryProps.defs[${scene}.wave].target`);
        run(`StoryProps.move(${scene},${v});StoryProps.move(${scene},${v},true);`);
        ok(run(`StoryProps.get(${scene}).done`),'prop completed without blocking the choice');
      }
      run(`_applyStoryChoice(${scene}.choices[${j}],${scene});_applyStoryChoice(${scene}.choices[0],${scene});$('storyNext').onclick();`);
      eq(run(`StoryFlow.state().events[StoryFlow.key(${scene})].answer`),j,'double-click cannot rewrite the answer');
      ok(run('!paused&&!currentStory'),'reply must restore pause ownership');
      const follow=run(`${scene}.choices[${j}].followup`);
      if(follow && run(`${scene}.wave!==60`))ok(run(`StoryFlow.echo(WAVE_STORY[WAVE_STORY.indexOf(${scene})+1]).includes(${scene}.choices[${j}].followup)`),'follow-up reaches the next main scene');
      replies++;
    }
    eq(run('mechanics()'),before,'neutral: '+i+' / '+j);
  }
}
run('Math.random=originalRandom;initDreamUI();');
for(let i=0;i<run('MercyPath.MERCY_ENCOUNTERS.length');i++)for(const answer of [0,1,'skip']){
  run(`G.wave=12;G.storyState=StoryFlow.blank();MercyPath.init();G.enemies[0].type=MercyPath.MERCY_ENCOUNTERS[${i}].enemyType;
      StoryFlow.setPlayback(true);Math.random=()=>{throw Error('merciful roll reached combat RNG')};`);
  const before=run('mechanics()');
  ok(run("MercyPath.startMercyDialogue(G.enemies[0])"),'actual encounter opens');
  if(answer==='skip')run('StoryFlow.setPlayback(false)');
  else run(`$('storyText').onclick();_applyStoryChoice(currentStory.choices[${answer}],currentStory);$('storyNext').onclick();`);
  run('Math.random=originalRandom;');
  eq(run('mechanics()'),before,'mercy keeps HP, enemy, damage and active curses exactly as found');
  ok(run('!MercyPath.isDialogueActive()&&!paused'),'no stuck dialogue on either branch or skip');
  if(answer!=='skip')ok(run('MercyPath._completed.size===1'),'same memory consumed on either response');
  encounters++;
}
run("StoryFlow.setPlayback(true);G.wave=12;MercyPath.init();G.enemies[0].type='phantom';MercyPath.CHANCE=1;Math.random=()=>{throw Error('combat RNG in mercy roll')};");
const beforeMercy=run('mechanics()');
ok(run('MercyPath.tryTrigger(G.enemies[0])'),'low HP chance uses presentation RNG');
run("StoryFlow.setPlayback(false);StoryFlow.setPlayback(true);MercyPath._lastMercyWave=-99;Math.random=originalRandom");
ok(!run('MercyPath.tryTrigger(G.enemies[0])'),'one offer per actor without enemy mutations');
eq(run('mechanics()'),beforeMercy,'trigger and skip never write to combat actors');
for(let i=0;i<run('DreamSound.MELODIES.length');i++){
  const before=run('mechanics()');
  run(`SFX.on=${i%2===0};const mel${i}=DreamSound.MELODIES[${i}];mel${i}.rewardSpec={gold:1e9,souls:1e9,healAll:true,healBed:true,overclock:9,dmgMul:4,fragment:'epic',storm:{energy:999},nova:{fire:500}};
    mel${i}.sequence.forEach(key=>DreamSound.recordClick(key));`);
  game.advance(1200);
  ok(run(`DreamSound._triggeredMelodies.includes(mel${i}.id)`),'real melody recorded');
  eq(run('mechanics()'),before,'melody changes only sound and reading history');
  melodies++;
}
eq(game.errors,[],'no timer errors');

// A skipped encounter has no diary credit, but its settled ID must not claim
// an invisible dialogue slot on a later wave (or after a save round trip).
for(const reload of [false,true])for(const skip of ['one','off']){
  const g=createGame(799),r=c=>g.run(c);
  r(`newGame();initDreamUI();G.experience='story';G.wave=12;paused=false;MercyPath.CHANCE=1;
    const actor=type=>({type,hp:10,maxHp:100,dead:false,boss:false});MercyPath.tryTrigger(actor('phantom'));`);
  ok(r("currentStory?.mercyId==='mercy_ghost'&&paused"),'first ghost is on screen');
  r(skip==='one'?"$('storySkip').onclick()":"StoryFlow.setPlayback(false);StoryFlow.setPlayback(true)");
  if(reload)r("newGame(JSON.parse(JSON.stringify(SaveSystem.capture())));paused=false;");
  r("G.wave=17");
  ok(!r("MercyPath.tryTrigger(actor('phantom'))"),'a repeated skipped ghost does not reopen');
  ok(r("!currentStory&&!paused&&!MercyPath._activeDialogue&&!MercyPath._completed.size"),'no invisible slot or diary credit');
  ok(r("MercyPath.tryTrigger(actor('healer'))&&currentStory?.mercyId==='mercy_spirit'&&paused"),'a different memory can still open');
  r("$('storyText').onclick();_applyStoryChoice(currentStory.choices[1],currentStory);$('storyNext').onclick()");
  eq(plain(r("Array.from(MercyPath._completed)")),['mercy_spirit'],'only the acknowledged memory is recorded');
  eq(g.errors,[]);
}
// The same tactical healer arrives whether, how, or when the player reads.
// Preserve a historical resident's room and cooldown; never recruit twice.
for(const mode of ['story','combat'])for(const reading of [false,true]){
  const g=createGame(3),r=c=>g.run(c);
  r(`newGame();G.experience='${mode}';StoryFlow.setPlayback(${reading});G.wave=9;startWave();`);
  eq(r('NPCGuardians.getRecruited().length'),0,'no medic before W11');
  r('G.state="build";startWave();');
  eq(r('NPCGuardians.getRecruited().length'),1,'one medic before the W11 dialogue');
  r('NPCGuardians._recruited[0].cooldown=.72;NPCGuardians.staffWave(11);NPCGuardians.staffWave(20);newGame(JSON.parse(JSON.stringify(SaveSystem.capture())));startWave();NPCGuardians.staffWave(20)');
  eq(plain(r('NPCGuardians.getRecruited().map(n=>[n.def.id,n.roomId,n.cooldown])')),[['healer_npc','lane_0',.72]],'W20, retries and save do not duplicate or refresh');
  r('NPCGuardians.initNPCs();NPCGuardians.staffWave(20);');
  eq(r('NPCGuardians.getRecruited().length'),1,'W20 old-save fallback');
  eq(g.errors,[]);
}
// Fresh runs never list an unavailable three-resident objective. Compatible
// v7 rosters still see it, and the original achievement pays exactly once.
{
  const g=createGame(721),r=c=>g.run(c);
  r(`newGame();globalThis.countNPC=()=>visibleAchievements().filter(a=>a.id==='npc3').length;
    const initial=JSON.parse(JSON.stringify(SaveSystem.capture()));NPCGuardians.staffWave(11);NPCGuardians.staffWave(20);`);
  eq(r('countNPC()'),0,'one scheduled healer never displays the legacy badge');
  eq(r('visibleAchievements().length'),r('ACHIEVEMENTS.length-1'));
  r(`const legacy=JSON.parse(JSON.stringify(initial));
    legacy.dream.npcs=[0,1,2].map(k=>({id:'npc_1',roomId:'lane_'+k}));newGame(legacy);`);
  eq(plain(r('[countNPC(),NPCGuardians.getRecruited().length,G.souls]')),[1,3,0],'legacy threshold is visible before earning');
  r('checkAchievements();checkAchievements()');
  eq(plain(r('[G.ach.npc3,G.souls,G.waveSpentSouls]')),[1,85,-85],'the original 85 souls pay once, not on dialogue');
  r('const earned=JSON.parse(JSON.stringify(SaveSystem.capture()));earned.dream.npcs=[];newGame(earned);checkAchievements()');
  eq(plain(r('[countNPC(),G.ach.npc3,G.souls]')),[1,1,85],'a historical badge survives without a current recruit');
  r('newGame(initial);checkAchievements()');
  eq(plain(r('[countNPC(),G.souls]')),[0,0],'a new run does not inherit an old badge');
  eq(g.errors,[]);
}
ok(run(`QUEST_CHAPTERS.every(q=>q.from===QUEST_ITEMS[q.item].from&&q.from===(q.enemy==='boss'?'任意首领':ENEMY_DEFS[q.enemy].name))`),'all item labels match their actual drop sources');
// Actual kill objective payouts stay tied to the objective, even if no one
// chooses a response and even with an untrustworthy display string.
for(const mode of ['story','combat']) {
  const g=createGame(3302),r=c=>g.run(c);
  r(`newGame();G.experience='${mode}';G.gold=1000;G.power=100;tryBuild('miner',0,0);ACHIEVEMENTS.forEach(a=>G.ach[a.id]=1);G.waveSpentGold=G.waveSpentSouls=0;
    globalThis.kills=[];globalThis.firstGold=G.gold;globalThis.firstHP=G.buildings[0].hp;globalThis.firstPower=G.power;
    for(const q of QUEST_CHAPTERS) {
      G.wave=q.unlockWave;QuestSystem.onWaveStart(G.wave);
      const enemy={type:q.enemy==='boss'?'final':q.enemy,boss:q.enemy==='boss',def:{},x:9,y:9};
      const before=[G.gold,G.souls,G.power];q.rewardText='获得 999999 金币';
      for(let k=0;k<q.need*4+3;k++)QuestSystem.onEnemyKilled(enemy);
      kills.push([G.gold-before[0],G.souls-before[1],G.power-before[2]]);
    }`);
  eq(plain(r('kills')),[[600,20,0],[1200,30,0],[2000,45,0],[3500,70,60],[6000,120,0],[12000,300,0]],'six objectives pay exactly once: '+mode);
  ok(r('G.quest.finished && G.waveSpentGold===-(G.gold-firstGold) && G.waveSpentSouls===-G.souls'),'auto-completion preserves the economic rewind');
  ok(r('Math.abs(G.fate.dmg-.36)<1e-9 && G.fate.rate===.08 && G.fate.range===.08 && Math.abs(G.buildings[0].hp-firstHP*1.12*1.3)<1e-9'),'only defined combat boosts remain');
  g.advance(6300);
  ok(r('!storyQueue.some(x=>QUEST_CHAPTERS.some(q=>q.hook===x)) && !QUEST_CHAPTERS.some(q=>q.hook===currentStory)'),'completed objectives cannot send a late request');
  eq(g.errors,[]);
}
console.log(JSON.stringify({suite:'story-neutrality',checked,replies,encounters,melodies}));
