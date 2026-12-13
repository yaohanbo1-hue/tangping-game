// SPDX-License-Identifier: Apache-2.0
// node tests/drill-sim.test.js — no DOM, renderer, timer, storage, quest,
// randomness from a live run, or other gameplay globals in this VM.
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8').replace(/\r\n?/g,'\n');
const makeBundle=require('../tools/drill-bundle');
const raw=makeBundle(read);
const fixture=vm.runInNewContext(['data.js','balance.js'].map(read).join('\n')+
  '\n'+raw+'\n Math.random=()=>{throw Error("outside RNG");};\n'+
  '({L:LanternDrill,read:()=>JSON.stringify([BUILD_DEFS,ENEMY_DEFS,SKILL_DEFS,runeSeq])})');
const {L}=fixture,before=fixture.read();
const plan=key=>Array.from(key,x=>({t:'turret',e:'tesla',l:'laser',f:'frost'})[x]||null);
function advance(battle,tick) {
  for(let i=battle.status().ticks;i<tick;i++)assert.ok(battle.next(),'unexpected end at '+i);
}
function finish(battle) {
  while(battle.next()){}
  const result=battle.result();
  assert.ok(result.ticks<=L.limit*L.fps);
  assert.equal(result.history[0].tick,0);
  assert.deepEqual(result.history.at(-1).damage,result.damage);
  for(let i=1;i<result.history.length;i++) {
    assert.ok(result.history[i].tick>result.history[i-1].tick);
    assert.notDeepEqual(result.history[i].damage,result.history[i-1].damage);
  }
  assert.equal(result.loss,result.damage.reduce((a,b)=>a+b));
  assert.equal(battle.cast('overclock'),false);
  assert.equal(battle.next(),false);
  assert.deepEqual(result,battle.result());
  return result;
}
function play(i,key,skill,at=0){
  const b=L.start(i,plan(key));
  assert.ok(b);assert.equal(b.result(),null);
  if(skill){
    advance(b,at);
    assert.ok(b.cast(skill));
    assert.equal(b.cast(skill),false);assert.equal(b.cast(skill==='freeze'?'overclock':'freeze'),false);
  }
  return finish(b);
}
function sample(b) {
  const enemies=[],bullets=[];
  b.draw({tower(){},effect(){},
    enemy:e=>enemies.push([e.lane,e.type,e.x,e.y,e.hp,e.shield,e.speed,e.atkCd]),
    shot:s=>bullets.push([s.x,s.y,s.dmg,s.type])});
  return {status:b.status(),outputs:b.outputs(),enemies,bullets};
}
for(const p of [null,{},[],Array(6),plan('......'),['__proto__',...plan('.....')],plan('llllll'),
  plan('t.t.t'),plan('ttttttt'),['miner',...plan('.....')]])assert.equal(L.start(0,p),null);
for(const i of [null,{},NaN,-1,1.56,3,'1'])assert.equal(L.start(i,plan('t.....')),null);
assert.equal(L.rewind(1,null),null);
assert.equal(L.rewind(0,{id:0,ticks:2000,plan:plan('t.....')}),null);
const src=plan('t.t.t.'), hold=L.start(0,src);
src.fill('laser');
assert.equal(hold.cast('meteor'),false);
assert.equal(hold.cast('constructor'),false);
assert.equal(hold.cast(''),false);
assert.deepEqual(finish(hold),play(0,'t.t.t.'));
assert.throws(()=>makeBundle(f=>f==='core.js'?read(f).replace('function tryBuild(','function missing('):read(f)),/boundary/);
assert.throws(()=>makeBundle(f=>f==='core.js'?read(f).replace('const clamp =','const clamp =/*localStorage*/'):read(f)),/storage/);
for(const [id,r] of L.rounds.entries()){
  const count=[0,0,0];
  let prev=-1;
  for(const [at,type,...where] of r.groups){
    assert.ok(at>=prev && at<L.limit);prev=at;
    for(const lane of where){
      assert.ok(lane>=0&&lane<3);count[lane]++;
      assert.equal(typeof type,'string');
    }
  }
  assert.equal(L.count(r),count.reduce((a,b)=>a+b));
  count.forEach((n,i)=>assert.ok(r.forecast[i].endsWith('× '+n)));
  const t=L.start(id,plan('t.t.t.')),u=L.start(id,plan('..l...'));
  u.cast('freeze');
  // Two simulations with different clocks/skills may interleave.
  for(let n=0;n<380;n++){t.next();if(n%2===0)u.next();}
  const copy=L.start(id,plan('t.t.t.'));advance(copy,380);
  assert.deepEqual(sample(t),sample(copy));
  assert.deepEqual(finish(t),finish(copy));
}
const contrast=[
  [0,'t.t.t.',null,0,'freeze'],[1,'t.l.t.','freeze',300,'overclock'],
  [2,'t.t.t.',null,0,'overclock'],[2,'e.f.e.',null,0,'freeze'],
  [2,'t.f.t.','overclock',240,'freeze'],[0,'t.t.t.','overclock',0,'freeze'],
];
const evidence=[];
for(const [id,key,skill,at,newSkill] of contrast){
  const s=play(id,key,skill,at), tick=L.rewindTick(s);
  const check=L.start(id,plan(key));advance(check,tick);
  const branch=L.rewind(id,s);assert.ok(branch);
  assert.deepEqual(sample(branch),sample(check),'same tick, enemies, hp, shots, and per-tower damage');
  assert.equal(branch.status().ticks,tick);
  assert.ok(tick<=Math.min(s.firstHit??Infinity,s.castAt??Infinity));
  assert.equal(L.rewind((id+1)%3,s),null);
  if(skill){advance(check,at);assert.ok(check.cast(skill));}
  assert.deepEqual(finish(check),s,'same action matches entire conclusion and damage trace');
  assert.ok(branch.cast(newSkill));
  const altered=finish(branch);
  assert.deepEqual(altered,play(id,key,newSkill,tick),'rewind equals a fresh play with the new action');
  evidence.push({id,key,tick,from:[s.status,s.kills,s.loss],to:[altered.status,altered.kills,altered.loss]});
}
assert.deepEqual(evidence[0].from,['clear',11,77]);assert.deepEqual(evidence[0].to,['clear',11,0]);
assert.deepEqual(evidence[1].from,['clear',11,180]);assert.deepEqual(evidence[1].to,['clear',11,0]);
assert.deepEqual(evidence[2].from,['breach',7,1187]);assert.deepEqual(evidence[2].to,['clear',13,530]);
assert.deepEqual(evidence[3].from,['clear',13,164]);assert.deepEqual(evidence[3].to,['clear',13,0]);
assert.equal(evidence[4].from[0],'time');
assert.equal(play(1,'t.t.t.','overclock',240).status,'breach');
assert.equal(play(1,'t.l.t.','overclock',240).status,'clear');
assert.ok(play(0,'t.t.t.').loss<play(0,'.t.t.t').loss,'column placement matters');
assert.equal(play(0,'t.f.t.','overclock',240).loss,0);
assert.equal(play(2,'l...l.','overclock',240).status,'breach');
assert.equal(play(2,'e.f.e.','overclock',240).loss,0);
assert.equal(fixture.read(),before);
console.log('Lamp drill: isolated kernel, three schedules, real placement, both powers, time / breach / clear, six deterministic rewinds',JSON.stringify(evidence));
