// No real saves or currencies. Only *in-run* payments are waived by G.admin.
// Both modes preserve ordinary affordability, payouts, run history and items.
const assert = require('node:assert/strict');
const { createGame } = require('./runtime');
const g = createGame(8822), run = g.run;
const read = expr => JSON.parse(run('JSON.stringify(' + expr + ')'));
let checks = 0;
function eq(expr, expected, label) { assert.deepEqual(read(expr), expected, label || expr); checks++; }
const money = '[G.gold,G.power,G.souls,G.waveSpentGold,G.waveSpentSouls]';
const empty = [0,0,0,0,0];
const start = (admin, mode='combat') => run(`newGame();G.experience='${mode}';G.admin=${admin};
  G.diffKey=G.admin?'admin':'normal';ACHIEVEMENTS.forEach(a=>G.ach[a.id]=1);`);
const reload = () => run('newGame(JSON.parse(JSON.stringify(SaveSystem.capture())))');
const rune = `{id:'fixture',name:'测试',q:'common',lv:0,affixes:[{k:'dmg',v:10}]}`;
start(true);
const probe=read(`[Cmd.build('miner',0,0),G.gold,G.waveSpentGold,upgradeRune(${rune}),
  Cmd.draw(1,'soul')?.length,Cmd.draw(1,'gold')?.length]`);
console.log('zero-balance admin: build/gold/spent/rune/soul draw/gold draw',probe);
assert.deepEqual(probe,[true,0,0,true,1,1]);
for(const mode of ['story','combat']){
  start(true,mode);
  eq('Cmd.build("turret",0,0)',true);
  eq('Cmd.build("miner",0,0)',false,'occupied cell still off limits');
  eq('Cmd.build("miner",-1,0)',false,'out of bounds');
  eq('Cmd.branchSelection(G.buildings[0],"a")',false,'branch is still level gated');
  run(`G.runeBag.push(${rune});upgradeRune(G.runeBag[0]);Cmd.socket(G.buildings[0],'fixture',0);
    Cmd.upgradeRuneIn(G.buildings[0],0);Cmd.upgradeSelection(G.buildings[0]);
    Cmd.upgradeAll(true);Cmd.upgradeAllMax();`);
  eq('[G.buildings[0].level,G.bed.lv,...G.doors.map(d=>d.lv)]',[50,50,50,50,50]);
  eq('Cmd.branchSelection(G.buildings[0],"a")',true);
  eq('Cmd.branchSelection(G.buildings[0],"b")',false,'branch irreversible');
  eq('[G.buildings[0].runes[0].lv,metaReward(true),SaveSystem.capture().v]',[2,0,7]);
  eq(money,empty);
  reload();eq('G.admin&&G.diffKey==="admin"&&G.buildings[0].branch==="a"',true);
  eq('Cmd.sellSelection(G.buildings[0])',true);
  eq('[G.runeBag[0].lv,G.buildings.length]',[2,0],'recycle the actual rune');
  eq(money,empty,'no refund for a free structure or levels');
  run('G.gold=71;G.souls=49;G.power=13;startWave();Cmd.build("turret",1,0);upgradeRune(G.runeBag[0]);');
  eq(money,[71,13,49,0,0],'nonzero budget also untouched');
  reload();reload();
  eq('[G.admin,G.gold,G.souls,G.runeBag[0].lv,G.buildings.length]',[true,71,49,3,1]);
  // v7 files before this fix could contain -60 gold from this very purchase.
  run(`globalThis.legacy=JSON.parse(JSON.stringify(SaveSystem.capture()));legacy.run.gold=-60;
    legacy.run.waveEcon.spentGold=131;SaveSystem.write(3,legacy);
    globalThis.raw=SaveSystem._slotRaw(3);newGame(SaveSystem.read(3));Cmd.build('miner',0,0);`);
  eq('[SaveSystem._slotRaw(3)===raw,legacy.run.gold,G.gold,G.admin,G.buildings.length]',[true,-60,0,true,2],'legacy read is non-destructive');
  start(false,mode);
  eq('Cmd.build("miner",0,0)',false);eq(`upgradeRune(${rune})`,false);
  eq('Cmd.draw(1,"soul")||Cmd.draw(1,"gold")||Cmd.draw(10,"gold")',null);
  eq(money,empty);
  run(`G.gold=60;G.souls=76;G.runeBag.push(${rune});startWave();Cmd.build("miner",0,0);
    upgradeRune(G.runeBag[0]);G.runeBag.push({...${rune},id:'drop'});G.waveRuneIds.push('drop');upgradeRune(G.runeBag[1]);`);
  eq(money,[0,0,0,60,38],'regular first upgrade paid and this-wave rune spending still rolls back');
  const refund=run('Math.round(BUILD_DEFS.miner.cost.gold*SELL_RATE)');
  run('Cmd.sellSelection(G.buildings[0])');
  eq(money,[refund,0,0,60-refund,38],'normal sale still refunds');
  reload();
  eq('[G.gold,G.souls,G.runeBag.length,G.runeBag[0].lv]',[refund,38,1,1],'drop cost and item roll back together');
}
for(const [equipped,trial,admin] of [
  [['freeAdmin','minerStart'],false,true],[['minerStart','freeAdmin'],false,true],
  [['freeAdmin','minerStart'],true,false],[['minerStart'],false,false]
]){
  start(false);
  run(`META.equipped=${JSON.stringify(equipped)};META.inv={freeAdmin:1,minerStart:2};
    applyEquippedPrizes({trial:${trial}});`);
  eq('[G.admin,G.buildings[0].level,META.inv.freeAdmin,META.inv.minerStart]',[admin,5,1,1]);
  eq(money,empty,'free starting gift cannot print a credit');
  run('G.fate.autoRebuild=1;destroyBuilding(G.buildings[0])');
  eq('G.buildings.length',1);eq(money,empty,'free rebuild cannot print a credit');
  eq('Cmd.build("miner",1,0)',admin,'trial still excludes permanent admin');
}
for(const admin of [false,true]){
  start(admin);
  run('placeBuildingAt("miner",BRANCH_AT);selected=G.buildings[0];updateDetail(true)');
  const branchPrices=read("Array.from($('detail').innerHTML.matchAll(/<em>(.*?)<\\/em>/g),m=>m[1])");
  assert.deepEqual(branchPrices.slice(-2),admin?['免费','免费']:read("Object.values(BUILD_DEFS.miner.branch).map(o=>o.cost.gold+'💰 '+o.cost.soul+'🔮')"));
  for(const choice of ['{isBed:true}','{isDoor:true,door:G.doors[0]}']){
    run('selected='+choice+';updateDetail(true)');
    eq("$('detail').innerHTML.includes('免费')",admin,'bed/gate displays current price rule');
  }
  run(`G.gold=2200;G.souls=30;startWave();globalThis.origRoll=rollLotteryItem;
    rollLotteryItem=()=>LOTTERY_POOL.find(i=>i.id==='d1');`); // isolate actual price from rewards
  eq('[Cmd.draw(1,"gold").length,Cmd.draw(10,"gold").length,Cmd.draw(1,"soul").length]',[1,10,1]);
  eq(money,admin?[2200,0,30,0,0]:[0,0,0,2200,30],'actual prices, no hidden ledger charge');
  run('rollLotteryItem=origRoll');reload();reload();
  eq('[G.admin,G.gold,G.souls]',admin?[true,2200,30]:[false,0,0],'payments survive wave restart');
  eq('Cmd.draw(100,"gold")||Cmd.draw(1,"invalid")',null,'input validity unchanged');
}
start(true);
run("startWave();rollLotteryItem=()=>LOTTERY_POOL.find(i=>i.id==='s2');Cmd.draw(1,'gold');rollLotteryItem=origRoll;");
eq(money,[0,0,45,0,-45],'one-time positive prizes are not payments');
reload();reload();eq('G.souls',45);
eq('[META.gold,META.runs,META.runHistory.length]',[0,0,0]);
assert.deepEqual(g.errors,[]);
console.log(checks+' checks: in-run costs, eligibility, gifts, trial rules, legacy v7 and restart passed');
