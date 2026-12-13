// Run node tests/save-import.test.js. Synthetic storage + controllable reader only.
const assert = require('node:assert/strict');
const {createGame} = require('./runtime');

const key = i => 'tangping_save_slot' + i;
const file = n => JSON.stringify({v:7, name:'存档'+n, run:{wave:n, diffKey:'normal', mode:'limited'}});
function fixture(slots = []) {
  const g=createGame(70);
  g.storage.set(key(0),file(4));
  g.storage.set('tangping_saves_index','keep-order');
  slots.forEach((data,i)=>{if(data!==null)g.storage.set(key(i+1),data);});
  g.run(`
    const pendingReaders=[], results=[];
    globalThis.FileReader = class {
      readAsText(raw) { this.result=raw; pendingReaders.push(this); }
    };
  `);
  const enqueue=(raw,slot=null)=>g.run('SaveSystem.importFile('+JSON.stringify(raw)+','+slot+',r=>results.push(r))');
  const finish=()=>{
    const result=JSON.parse(g.run('pendingReaders.shift().onload();JSON.stringify(results.shift())'));
    assert.equal(g.storage.get(key(0)),file(4));
    assert.equal(g.storage.get('tangping_saves_index'),'keep-order');
    assert.equal(g.storage.has(key(null)),false);
    return result;
  };
  return {g,enqueue,finish};
}
for (const raw of [file(1),'','{','null','{}',JSON.stringify({v:99,run:{wave:14}})]) {
  const {g,enqueue,finish}=fixture([raw,file(2),file(3)]);
  const before=[...g.storage];
  enqueue(file(27));
  assert.deepEqual(finish(),{ok:false,reason:'full'});
  assert.deepEqual([...g.storage],before,'do not overwrite a full, damaged or newer slot');
}
{
  const {g,enqueue,finish}=fixture(['',null,file(3)]);
  assert.equal(g.run('SaveSystem.list()[1].info.broken'),true);
  enqueue(JSON.stringify({game:'shoudengren-nightmare',data:JSON.parse(file(29))}));
  const r=finish();
  assert.ok(r.ok); assert.equal(r.slot,2);
  assert.equal(g.storage.get(key(1)),'');
  assert.equal(JSON.parse(g.storage.get(key(2))).run.wave,29);
  assert.equal(g.storage.get(key(3)),file(3));
}
{
  const {g,enqueue,finish}=fixture();
  enqueue(file(5)); enqueue(file(6)); enqueue(file(7));
  g.storage.set(key(1),file(2)); // another write while FileReader was pending
  assert.equal(finish().slot,2); assert.equal(finish().slot,3);
  assert.equal(finish().reason,'full');
  assert.deepEqual([1,2,3].map(i=>JSON.parse(g.storage.get(key(i))).run.wave),[2,5,6]);
  enqueue(file(8),2); // explicit-slot API still obeys its caller
  assert.ok(finish().ok); assert.equal(JSON.parse(g.storage.get(key(2))).run.wave,8);
}
{
  const {g,enqueue,finish}=fixture([file(2)]);
  const before=[...g.storage];
  for (const [raw,reason] of [['{','json'],['{}','format'],[file(-1),'invalid']]) {
    enqueue(raw);assert.equal(finish().reason,reason);
  }
  g.run("localStorage.getItem=()=>{throw Error('blocked')}");
  enqueue(file(12));assert.equal(finish().reason,'storage-blocked');
  assert.deepEqual([...g.storage],before,'unknown storage must not be treated as empty');
}
{
  const {g,enqueue,finish}=fixture();
  // A real v2 single-slot shape has no run wrapper and can omit all doors.
  enqueue(JSON.stringify({v:2,wave:3,gold:60,buildings:[{t:'miner',c:0,r:0,lv:1,hp:100}]}));
  assert.equal(finish().slot,1);
  g.run('newGame(SaveSystem.read(1))');
  assert.equal(g.run('G.wave===3 && G.gold===60 && G.buildings[0].type==="miner" && G.doors.length===3'),true);
  assert.deepEqual(g.errors,[]);
  const before=[...g.storage];
  const d=JSON.parse(g.run('JSON.stringify(SaveSystem.capture())'));
  d.doors[0].hp=300;d.doors[2].hp=315;
  for(const bad of [null,[],1,'bad']){
    d.doors[1]=bad;
    enqueue(JSON.stringify(d));
    assert.equal(finish().reason,'invalid');
    assert.deepEqual([...g.storage],before,'a bad door cannot consume a manual slot');
  }
  d.doors[1]=null;
  const old=JSON.stringify(d);
  g.storage.set(key(2),old); // A former release accepted this malformed entry.
  g.run('newGame(SaveSystem.read(2))');
  assert.equal(g.run('G.doors[0].hp===300 && G.doors[1].hp===420 && G.doors[2].hp===315'),true);
  assert.equal(g.run('G.buildings[0]?.type==="miner" && G.buildings[0].hp===100'),true);
  assert.equal(g.storage.get(key(2)),old,'best-effort recovery does not rewrite the file');
  assert.equal(g.errors.length,1);assert.match(g.errors[0],/第 2 路门结构异常/);
}
console.log('save import passed: occupied / unreadable / future / incomplete / interleaved / explicit-slot / malformed / blocked');
