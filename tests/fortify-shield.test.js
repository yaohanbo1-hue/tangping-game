// Isolated fixture: purchase through the real technology and building APIs.
// No changes to the real player profile. Gear, construction, damage and
// restorative effects all run through the normal simulation.
const {createGame}=require('./runtime');
const assert=require('node:assert/strict');
const g=createGame(517),run=g.run;
const near=(expr,expected,msg)=>assert.ok(Math.abs(run(expr)-expected)<1e-7,msg+': '+run(expr)+' instead of '+expected);
const eq=(expr,expected,msg)=>assert.equal(run(expr),expected,msg);
const reload=()=>run('newGame(JSON.parse(JSON.stringify(SaveSystem.capture())));globalThis.target=G.buildings[0]');
const setup=()=>run(`newGame();G.wave=55;G.gold=G.power=100000000;G.souls=1000;
  tryBuild('turret',0,0);globalThis.target=G.buildings[0];
  for(let i=0;i<4;i++)buyTech('structure');`);
setup();
run('updateEconomy(1)');eq('target.shieldMax',0,'no unearned shield');
const hp=run('target.maxHp'),souls=run('G.souls');
run("buyTech('fortify');updateEconomy(1)");
eq('G.tech.fortify',1);eq('G.souls',souls-6);
near('target.shieldMax',hp*.03,'first level uses actual building HP');
near('target.shield',5,'normal recharge, not an instant refill');
run('updateEconomy(2);damageTarget(target,3)');
near('target.shield',hp*.03-3,'damage consumes shield first');near('target.hp',hp,'no loss to body');
for(let i=0;i<3;i++){
  reload();
  near('target.shield',hp*.03-3,'repeated load does not restore spent capacity');
  run('updateEconomy(0)');near('target.shieldMax',hp*.03,'no compound on load');
}
run('damageTarget(target,20)');
near('target.hp',hp-(23-hp*.03),'excess damage reaches the building');
run("for(let i=0;i<8;i++)buyTech('fortify');updateEconomy(40)");
eq('G.tech.fortify',6);near('target.shield',hp*.18,'legitimate maximum level');
eq('G.doors.every(d=>d.shield===0&&d.shieldMax===0)&&G.bed.shieldMax===0',true,'no free bed or gate shield');
run("tryUpgrade(target);tryBuild('miner',2,0);updateEconomy(.5)");
near('target.shieldMax',run('target.maxHp')*.18,'level updates capacity');
near('G.buildings[1].shieldMax',run('G.buildings[1].maxHp')*.18,'later purchases');
run("setBuildingLevel(target,BRANCH_AT);tryBranch(target,'a');buyTech('fortress');updateEconomy(1)");
near('target.shieldMax',run('target.maxHp')*.18,'branch and health technology');
run("useSkill('mend')");near('target.shield',run('target.shieldMax'),'mend refills actual capacity');
run(`globalThis.old=JSON.parse(JSON.stringify(SaveSystem.capture()));
 old.buildings[0].shield=old.buildings[0].shieldMax=0;
 newGame(old);globalThis.target=G.buildings[0];updateEconomy(.25);`);
near('target.shieldMax',run('target.maxHp')*.18,'previous v7 missing the passive');
near('target.shield',1.25,'legacy recovery is not a free refill');
run('G.tech.fortify=200;updateEconomy(0)');
near('target.shieldMax',run('target.maxHp')*.18,'old out-of-range levels cannot multiply the cap');
for(const order of [['turret','shield'],['shield','turret']]){
  run(`newGame();G.gold=G.power=1e7;G.tech.fortify=1;
    tryBuild('${order[0]}',0,0);tryBuild('${order[1]}',1,0);
    globalThis.target=G.buildings.find(b=>b.type==='turret');
    globalThis.source=G.buildings.find(b=>b.type==='shield');
    updateEconomy(20);damageTarget(target,8);`);
  near('target.shieldMax',60,'strong core wins, no stacking');
  near('target.shield',52,'aura protects');
  near('CombatTelemetry.snapshot(source).absorbed',8,'core gets actual shield work');
  run('sellBuilding(source);updateEconomy(0)');
  near('target.shield',6.6,'sold core does not leave over-cap shielding');
  run('damageTarget(target,1);updateEconomy(.5)');
  near('CombatTelemetry.snapshot(source).absorbed',8,'passive not credited to an absent source');
  run("G.tech.fortify=6;setBuildingLevel(target,40);tryBuild('shield',0,1);globalThis.weak=G.buildings.at(-1);updateEconomy(100);damageTarget(target,5)");
  near('target.shieldMax',run('target.maxHp')*.18,'passive beats weaker core');
  near('CombatTelemetry.snapshot(weak).absorbed',0,'weak source gets no phantom credit');
}
setup();
run(`buyTech('fortify');tryBuild('repair',1,0);globalThis.supply=G.buildings[1];
 setBuildingLevel(supply,BRANCH_AT);tryBranch(supply,'b');updateEconomy(1);`);
near('target.shieldMax',run('bstat(supply).shield'),'repair ability provides the higher capacity');
near('target.shield',23,'repair and normal recharge are both retained');
near('CombatTelemetry.snapshot(supply).recharged',run('[G.bed,...G.doors,...G.buildings].reduce((v,t)=>v+t.shield,0)'),
  'effective recharge across the protected buildings and defenses is measured once');
run('startWave();damageTarget(target,7)');
const wounded=run('target.shield');
reload();run('step(.5)');
eq('G.resumeWave',true);near('target.shield',wounded,'no free shields while choosing restart layout');
assert.deepEqual(g.errors,[]);
console.log('Fortify: pay, recharge, damage, six levels, upgrade, load, stronger source, sale, telemetry and restart passed.');
