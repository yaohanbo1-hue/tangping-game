// Bounded fixtures use the real quest, upgrade, inventory, health and save code.
// No force-completed checkpoint or invented resources count as a natural run.
const assert=require('node:assert/strict');
const {createGame}=require('./runtime');
const g=createGame(60253),run=g.run;
const sample=expr=>JSON.parse(run('JSON.stringify('+expr+')'));
const eq=(expr,expect,label)=>assert.deepEqual(sample(expr),expect,label);
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-7,label+': '+a+' vs '+b);
const reload=()=>run('newGame(JSON.parse(JSON.stringify(SaveSystem.capture())))');
run(`
  globalThis.hp=()=>G.buildings.map(b=>[b.hp,b.maxHp]);
  globalThis.winChapter=id=>{
    const q=QUEST_CHAPTERS.find(d=>d.id===id);
    QuestSystem._s.idx=QUEST_CHAPTERS.indexOf(q);
    const prog=QuestSystem._ch(id);prog.items=q.need;
    QuestSystem._complete(q,prog);
  };
`);
for(const mode of ['story','combat']){
  run(`newGame();G.experience='${mode}';G.wave=55;G.gold=G.souls=G.power=1e7;
    tryBuild('turret',0,0);G.buildings[0].hp-=70;`);
  const base=run('G.buildings[0].maxHp');
  let factor=1,i=0;
  for(const [id,scale] of [['q3',1.12],['q6',1.3]]){
    run(`winChapter('${id}')`);factor*=scale;i++;
    near(run('G.buildings[0].hp'),(base-70)*factor,'combat objective retains the current injury ratio');
    near(run('G.buildings[0].maxHp'),base*factor,'combat objective raises max HP');
    const reward=sample('[G.gold,G.souls,G.fate.dmg,hp()]');
    run(`winChapter('${id}')`);eq('[G.gold,G.souls,G.fate.dmg,hp()]',reward,'no repeat payment');
    for(let j=0;j<3;j++){
      reload();
      near(run('G.buildings[0].hp'),(base-70)*factor,'schema 7 keeps wounded HP');
      near(run('G.buildings[0].maxHp'),base*factor,'schema 7 retains '+id+' without stacking');
      eq('[G.bed.maxHp,...G.doors.map(d=>d.maxHp)]',[420,420,420,420],'objectives never buff the bed or gates');
      eq('[G.gold,G.souls,G.fate.dmg]',reward.slice(0,3),'reading does not pay again');
    }
    assert.equal(run(`tryBuild('turret',${i},0)`),true);
    near(run(`G.buildings[${i}].maxHp`),base*factor,'later build');
  }
  assert.equal(run('tryUpgrade(G.buildings[0])'),true);
  near(run('G.buildings[0].maxHp'),base*1.35*factor,'level up');
  near(run('G.buildings[0].maxHp-G.buildings[0].hp'),70*factor,'level does not discard injuries');
  run("buyTech('structure');setBuildingLevel(G.buildings[1],BRANCH_AT);");
  assert.equal(run("tryBranch(G.buildings[1],'a')"),true);
  const max=base*(1+(run('BRANCH_AT')-1)*.35)*factor*1.12*1.3;
  near(run('G.buildings[1].maxHp'),max,'tech + branch');
  reload();near(run('G.buildings[1].maxHp'),max,'branched reloaded');
  run(`newGame();G.gold=1e5;tryBuild('turret',0,0);
    globalThis.legacy=JSON.parse(JSON.stringify(SaveSystem.capture()));
    legacy.progress.quest=null;legacy.run.fate.hpMul=1.2;legacy.buildings[0].hp=79;
    newGame(legacy);`);
  near(run('G.buildings[0].maxHp'),base*1.2,'legacy non-quest bonus');
  eq('G.buildings[0].hp',79,'old HP is not healed');
}
for(const trial of [null,'thin_doors']){
  run(`newGame();G.wave=55;G.souls=1000;G.tech.fortify=4;
    G.trialId=${JSON.stringify(trial)};setBedLevel(1);G.doors.forEach(d=>setDoorLevel(d,1));
    G.bed.hp-=30;buyTech('fortress');`);
  const bed=630*(trial ? .85 : 1),door=630*(trial ? .70 : 1);
  near(run('G.bed.maxHp'),bed,'fortress bed');
  near(run('G.bed.hp'),bed-30,'fortress keeps existing damage');
  near(run('G.doors[0].maxHp'),door,'fortress gate');
  reload();near(run('G.bed.hp'),bed-30,'fortress keeps wound on retry');
  run("useSkill('mend')");near(run('G.bed.hp'),bed,'mend now fills real HP');
}
for(const [hp,broken,expect] of [[0,true,true],[60,true,true],[105,true,true],[106,true,false],[60,false,false]]){
  run(`newGame();G.doors[0].hp=${hp};G.doors[0].broken=${broken};updateEconomy(1/60);`);
  eq('G.doors[0].broken',expect,'live threshold');
  reload();eq('[G.doors[0].hp,G.doors[0].broken]',[hp,expect],'same threshold on read');
}
for(const choices of [['cozyBed','ironDoor'],['minerStart','freeGen']]){
  const refs=[];
  for(let p=0;p<3;p++){
    const order=choices.slice();order.splice(p,0,'hpBoost');
    run(`newGame();META.equipped=${JSON.stringify(order)};META.inv=Object.fromEntries(META.equipped.map(k=>[k,1]));
      applyEquippedPrizes();`);
    const data='[G.bed.maxHp,G.doors[0].maxHp,...G.buildings.map(b=>b.maxHp)]';
    const caps=sample(data);
    assert.deepEqual(caps,choices[0]==='cozyBed'?[915,2730]:[630,630,648,576],'order '+order.join(','));
    eq('Object.keys(META.inv)',[],'each gift consumed exactly once');
    reload();eq(data,caps,'no gain or loss on save');
    refs.push(caps);
  }
  assert.deepEqual(refs,[refs[0],refs[0],refs[0]]);
}
assert.deepEqual(g.errors,[]);
console.log('Combat Q3/Q6 × story and pure combat, injured/branched/legacy towers, trial fortress, 25% gates, six gift orders: passed.');
