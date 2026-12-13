const assert=require('node:assert/strict'),{createGame}=require('./runtime');
let checks=0;
const equal=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;},ok=(v,m)=>{assert.ok(v,m);checks++;};
const plain=v=>JSON.parse(JSON.stringify(v));
const setup=(slot=2,experience='story',state='build')=>{
  const g=createGame(412);
  g.run(`newGame();G.experience='${experience}';G.state='${state}';G.wave=${slot};G.gold=0;G.power=0;G.souls=0;
    G.skills.freeze=29;G.doors[0].hp=100;G.bed.hp=323;G.waveSpentGold=7;G.waveSpentSouls=3;paused=false;NightWatch.init();
    globalThis.capture=()=>JSON.stringify([G.gold,G.power,G.souls,G.skills,G.waveSpentGold,G.waveSpentSouls,G.tech,G.doors,G.bed,
      G.buildings,G.buff,G.fate,G.fateWave,G.stats,G.prize,G.affection,G.runeBag,G.event,G.ach,G.spawnQueue,G.bossQueue,G.quest,META]);`);
  return g;
};
const names=new Set(),replies=new Set();
for(const experience of ['story','combat']) for(let wave=3;wave<=55;wave+=4)for(const id of ['prepare','venture','pass']){
  const g=setup(wave-1,experience),run=code=>g.run(code),desc=experience+' W'+wave+' '+id;
  const offer=plain(run('NightWatch.view()'));
  names.add(offer.title);
  equal(offer.nextWave,wave,desc+' cadence');
  equal(offer.choices.map(c=>c.id),['prepare','venture','pass'],desc+' two replies and a silent exit');
  ok(offer.choices.every(c=>!c.disabled&&!('cost'in c)&&!('reward'in c)&&!('payment'in c)),desc+' no fee or prize, even at 0 resources');
  const before=run('capture()');
  run("Math.random=()=>{throw Error('combat RNG touched')}");
  ok(run(`NightWatch.choose('${id}')`),desc);
  equal(run("NightWatch.choose('venture')"),false,desc+' only once');
  equal(run('capture()'),before,desc+' no immediate mutation');
  run(`G.wave=${wave};G.state='wave';G.spawnQueue=[{type:'grunt',lane:2},'sprinter'];G.bossQueue=['lord'];`);
  const entering=run('capture()');
  run('NightWatch.onWaveStart();NightWatch.onWaveStart();NightWatch.tick(.2);NightWatch.init(NightWatch.serialize());NightWatch.onWaveStart();');
  equal(run('capture()'),entering,desc+' every queue, route, cooldown and HP unchanged');
  run('NightWatch.onWaveEnd();NightWatch.onWaveEnd();');
  equal(run('capture()'),entering,desc+' no delayed settlement');
  equal(run('NightWatch.view().history.length'),id==='pass'?0:1,desc+' at most one reply');
  if(id!=='pass')replies.add(run('NightWatch.view().result.description'));
  equal(run('NightWatch.view().active'),null);
  equal(g.errors,[]);
}
equal(names.size,14,'all 14 margins contain different writing');
equal(replies.size,28,'each written choice receives its own reply');
for(const slot of [0,1,3,5,56,60])equal(setup(slot).run('NightWatch.view().available'),false,'bounded cadence at '+slot);
const unknown=setup();
ok(!unknown.run("NightWatch.choose('overload')"),'unsupported IDs are rejected');
unknown.run("NightWatch.init({decided:{'1':'prepare','3':'pass','9999':'venture'}});");
equal(plain(unknown.run('NightWatch.serialize().decided')),{'3':'pass'},'only real waves can be marked read');
const chatter=setup(10);chatter.run("G.state='wave';G.stats.leaks++;NightWatch.tick(.1);NightWatch.tick(.1);G.stats.bossInterrupts=1;NightWatch.tick(.1);G.bed.hp=50;NightWatch.tick(.1);");
equal(chatter.run('NightWatch.view().messages.length'),3,'three real state changes, no repeated bark');
chatter.run('for(let i=0;i<20;i++)NightWatch.tick(.1);');equal(chatter.run('NightWatch.view().messages.length'),3);

// True battle save/reload paths, including optional notes written from a
// restarted battle preparation. Test untrusted old actions as inert history.
for(const during of [true,false]) {
  const g=setup(6,'combat'),run=c=>g.run(c);
  run('G.gold=300;G.souls=17;G.power=11;G.waveSpentGold=0;G.waveSpentSouls=0;');
  if(during)run('startWave();newGame(JSON.parse(JSON.stringify(SaveSystem.capture())))');
  ok(run("NightWatch.choose('venture')"),'can write during either preparation');
  run('startWave()');
  const before=run('JSON.stringify([G.gold,G.power,G.souls,G.skills,G.doors,G.waveSpentGold,G.waveSpentSouls])');
  for(let i=0;i<3;i++){
    run('newGame(JSON.parse(JSON.stringify(SaveSystem.capture())));');
    equal(run("NightWatch.choose('prepare')"),false,'one submitted letter during save/retry');
    equal(run('NightWatch.view().active.kind'),'note','a pending letter survives JSON save');
    run('startWave();');
    equal(run('JSON.stringify([G.gold,G.power,G.souls,G.skills,G.doors,G.waveSpentGold,G.waveSpentSouls])'),before,'no resettlement or cooldown refund after reload '+i);
  }
  run('NightWatch.onWaveEnd();G.state="build";newGame(JSON.parse(JSON.stringify(SaveSystem.capture())));NightWatch.onWaveEnd()');
  equal(run('NightWatch.view().history.length'),1,'a received reply never duplicates');
  equal(g.errors,[]);
}
for(const [wave,kind,id]of [[7,'freeze','venture'],[7,'overload','prepare'],[11,'lure','prepare'],[11,'seal','venture'],[15,'deposit','prepare'],[19,'route','prepare'],[19,'spread','venture']]){
  const g=setup(wave-1),run=c=>g.run(c);
  run(`G.gold=966;G.souls=270;G.fate.dmg=.18;G.affection['林小夏']=4;G.melodyBuff={wavesLeft:2,dmgMul:1.5};
    const old=JSON.parse(JSON.stringify(SaveSystem.capture()));
    old.run.nightWatch={version:1,decided:{${wave}:'${id}'},active:{kind:'${kind}',wave:${wave},deposit:1e12,reward:1e12},result:{title:'付款',description:'获得金币'}};
    newGame(old);`);
  equal(run('NightWatch.serialize().active'),null,kind+' retired contract never rearmed');
  equal(run('NightWatch.view().result'),null,kind+' no false offer to pay again');
  equal(run(`NightWatch.choose('${id}')`),false,kind+' used slot preserved');
  equal(plain(run("([G.gold,G.souls,G.fate.dmg,G.affection['林小夏'],G.melodyBuff.dmgMul])")),[966,270,.18,4,1.5],kind+' historical state preserved');
  const before=run('capture()');
  run(`G.wave=${wave};G.state='wave';NightWatch.onWaveStart();NightWatch.tick(1);NightWatch.onWaveEnd()`);
  equal(run('capture()'),before,kind+' no additional benefit or cost');
}
const silent=setup(2);
silent.run("NightWatch.choose('prepare');G.wave=3;NightWatch.onWaveEnd();G.wave=6;NightWatch.choose('pass');NightWatch.init(NightWatch.serialize())");
equal(silent.run('NightWatch.view().result'),null,'blank page does not pretend to receive the previous reply');
equal(silent.run('NightWatch.view().history.length'),1,'the earlier reply remains in history');
const skillCompatibility=setup(6);skillCompatibility.run('globalThis.legacy=JSON.parse(JSON.stringify(SaveSystem.capture()));delete legacy.run.skills;newGame(legacy);');
ok(skillCompatibility.run('SKILL_KEYS.every(key=>G.skills[key]===0)'),'old saves without cooldowns retain the ready-by-default migration');
skillCompatibility.run("globalThis.dirty=JSON.parse(JSON.stringify(SaveSystem.capture()));dirty.run.skills={freeze:1e12,overclock:-5,mend:'not-a-number',repel:null,siphon:NaN};newGame(dirty);");
equal(skillCompatibility.run('G.skills.freeze'),skillCompatibility.run('SKILL_DEFS.freeze.cd'),'oversized saved cooldown is bounded by its actual skill');
equal(skillCompatibility.run('G.skills.overclock'),0,'negative saved cooldown cannot produce a permanent bonus');
equal(skillCompatibility.run('G.skills.mend'),0,'invalid saved cooldown falls back to ready');
equal(skillCompatibility.run('G.skills.repel'),0,'null cooldown migrates safely');
equal(skillCompatibility.run('G.skills.siphon'),0,'NaN cooldown migrates safely');
console.log('Night watch: '+checks+' free-note, combat neutrality, save, migration and message checks passed');
