// No HP overrides: real scaling exceeds the old magic priority floor on hard
// and hell even in the 60-wave campaign, and on every endless difficulty.
const assert = require('node:assert/strict');
const {createGame} = require('./runtime');
let checks=0, highHp=0;
for(const mode of ['limited','unlimited'])for(const difficulty of ['normal','hard','hell']){
  const g=createGame(28);
  const rows=JSON.parse(g.run(`newGame();G.experience='combat';G.mode='${mode}';G.diffKey='${difficulty}';
    G.state='wave';G.gold=1000;tryBuild('turret',0,0);const tower=G.buildings[0];
    cycleTargetMode(tower);cycleTargetMode(tower);
    const checks=[];
    for(let wave=5;wave<=${mode==='limited'?60:125};wave+=5){
      G.wave=wave;G.enemies=[];G.bullets=[];tower.cd=0;
      const boss=spawnEnemy('boss',wave,0);
      boss.x=tower.x-100;boss.y=tower.y;
      updateTowers(1/60);
      checks.push({wave,hp:boss.hp,target:G.bullets[0]?.target===boss});
    }
    JSON.stringify(checks)`));
  for(const {wave,hp,target} of rows){
    ++checks;if(hp>=1e9)++highHp;
    assert.ok(target,mode+' '+difficulty+' wave '+wave+' sole eligible target at '+hp+' HP');
  }
  assert.equal(g.run('tower.targetMode'),'weakest');
  assert.deepEqual(g.errors,[]);
}
assert.ok(highHp>0);
{
  const g=createGame(163);
  const results=JSON.parse(g.run(`newGame();G.experience='combat';G.diffKey='hell';G.wave=60;G.state='wave';
    G.gold=1000;tryBuild('turret',0,0);
    const tower=G.buildings[0],range=bstat(tower).range;
    function add(type,distance){
      const e=spawnEnemy(type,60,0);e.x=tower.x-distance;e.y=tower.y;return e;
    }
    const first=add('boss',120),second=add('boss',90),small=add('grunt',110);
    const weakest=()=>findTarget(tower,range,'weakest');
    const observations=[first.hp>1e9 && first.hp===second.hp && small.hp<first.hp,
      weakest()===small,findTarget(tower,range,'strongest')===first,findTarget(tower,range,'nearest')===second];
    small.untargetable=true;observations.push(weakest()===first);
    first.dead=true;observations.push(weakest()===second);
    second.x=tower.x-range-1;observations.push(weakest()===null);
    small.untargetable=false;observations.push(weakest()===small);
    JSON.stringify(observations)`));
  assert.ok(results.every(Boolean),'mixed targets, ties, stealth, death, range and other priorities');
  assert.deepEqual(g.errors,[]);
}
console.log('Weakest selection:',checks,'scaled boss cases, including',highHp,'at or above 1 billion HP, plus mixed priorities passed.');
