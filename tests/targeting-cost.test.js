// A deterministic work counter, not device FPS. Exercises the same attack and
// enemy order as the pre-optimization distance-sort reference.
const assert=require('node:assert/strict');
const {createGame}=require('./runtime');
const game=createGame(93811);
const result=JSON.parse(game.run(`
newGame();G.experience='combat';G.wave=38;G.gold=100000;
tryBuild('laser',0,0);
const tower=G.buildings[0],spec={dmg:50,range:600,multi:3,pierce:5};
for(let i=0;i<95;i++){
  const e=spawnEnemy('grunt',G.wave,i%3);
  e.x=tower.x-25-((109*i)%780);e.y=tower.y+((41*i)%380)-190;
  e.hp=e.maxHp=1e10;e.untargetable=i%21===0;
}
let calls=0;
const original=Math.hypot;
Math.hypot=(x,y)=>{calls++;return original(x,y);};
const aim=findTarget(tower,spec.range,'nearest'),nearestCalls=calls;
const oldDamage=applyDamage,hits=[];
applyDamage=(e,...args)=>{hits.push(G.enemies.indexOf(e));return oldDamage(e,...args);};
fire_(tower,aim,spec);
const shotCalls=calls-nearestCalls;
applyDamage=oldDamage;calls=0;
const ordered=arr=>arr.sort((a,b)=>dist(a,tower)-dist(b,tower));
const direct=ordered(G.enemies.filter(e=>!e.dead&&!e.untargetable&&dist(e,tower)<=spec.range)).slice(0,spec.multi);
const expected=[];
for(const target of direct){
  let count=0;
  const angle=Math.atan2(target.y-tower.y,target.x-tower.x);
  for(const e of ordered(G.enemies.filter(e=>!e.dead))){
    if(count>=spec.pierce)break;
    const d=Math.atan2(e.y-tower.y,e.x-tower.x)-angle;
    if(Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.24 && dist(e,tower)<=spec.range+40){
      expected.push(G.enemies.indexOf(e));count++;
    }
  }
}
Math.hypot=original;
JSON.stringify({nearest:aim===direct[0],nearestCalls,shotCalls,referenceCalls:calls,expected,hits})
`));
assert.ok(result.nearest && result.nearestCalls<=95);
assert.equal(result.hits.length,13);
assert.deepEqual(result.hits,result.expected);
assert.ok(result.shotCalls<=4*95 && result.shotCalls<result.referenceCalls,
  'one distance evaluation per candidate per scan, not per sort comparison');

// Equal distances, wrapped angles and exact range boundary. Stealth blocks
// explicit selection but not piercing hits; the next beam must rescan deaths.
const edge=JSON.parse(game.run(`
G.enemies=[];
for(const [dx,dy] of [[-10,0],[-10,0],[-8,0],[-11,0],[0,9],[-9,-.1]]){
  const e=spawnEnemy('grunt',G.wave,1);e.x=tower.x+dx;e.y=tower.y+dy;
}
G.enemies[2].untargetable=true;
const ids=(...args)=>laserTargets(tower,10,...args).map(hit=>G.enemies.indexOf(hit.enemy));
const before=ids(),beam=ids(Math.PI);G.enemies[0].dead=true;
JSON.stringify({before,beam,after:ids(Math.PI)})
`));
assert.deepEqual(edge,{before:[4,5,0,1],beam:[2,5,0,1],after:[2,5,1]});
for (const level of ['low','medium','high']) {
  assert.ok(game.run(`(()=>{
    Graphics.set('${level}');G.effects=[];
    for(let i=0;i<Graphics.profile.beams*2;i++)addEffect({type:['impact','arc','laser'][i%3]});
    addEffect({type:'curse'});addEffect({type:'meteor'});addEffect({type:'laser'});
    return G.effects.length===Graphics.profile.beams+2 && G.effects.at(-1).type==='meteor';
  })()`));
}
assert.deepEqual(game.errors,[]);
console.log('Targeting: same 13 ordered hits; reference '+result.referenceCalls+' vs '+result.shotCalls+' distance calls; tie, stealth, death and FX caps passed.');
