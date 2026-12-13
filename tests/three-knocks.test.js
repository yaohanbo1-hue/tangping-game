// node tests/three-knocks.test.js
const assert=require('node:assert/strict'),{createGame}=require('./runtime');
const games=[];
let checks=0;
const check=(ok,why)=>{assert.ok(ok,why);checks++};
const same=(a,b,why)=>{assert.deepEqual(a,b,why);checks++};
function create(seed=307){
  const g=createGame(seed);games.push(g);
  g.run('newGame();SFX.on=false;StoryFlow.setPlayback(false);paused=false;');
  return g;
}
const plain=(g,expr)=>JSON.parse(g.run('JSON.stringify('+expr+')'));
const view=g=>plain(g,'ThreeKnocks.view()');
const act=(g,key)=>g.run('ThreeKnocks.inspect('+JSON.stringify(key)+')');
const shine=g=>g.run('ThreeKnocks.shine()');
const fields='JSON.stringify([G.wave,G.state,G.bed,G.doors,G.gold,G.power,G.souls,G.stats,G.skills,G.storyState,META.storySeen,META.endingIds,G.nightWatch,HiddenSecrets.view(),RainPrints.serialize(),NightLedger.serialize()])';
const g=create(),run=g.run;
check(view(g).stage===0&&view(g).cards.every(c=>!c.title)&&!view(g).notes.length,'no ending spoilers or automatic play');
check(!run('ThreeKnocks.shine()||ThreeKnocks.aim(24)||ThreeKnocks.choose("window")||ThreeKnocks.replay()||ThreeKnocks.refold()'),'no skipping');
run('HiddenSecrets.interact("window");RainPrints.inspect("cat");NightLedger.inspect("lamp");globalThis.before='+fields+'; Math.random=()=>{throw Error("room used gameplay RNG")};');
check(!act(g,'door').ok&&act(g,'lamp').ok,'touch the lamp to start');
same(view(g).notes,[0,1,2],'first wave, even doors: rising chime');
check(!run('ThreeKnocks.aim(123)||ThreeKnocks.aim("24")||ThreeKnocks.aim(-1)||ThreeKnocks.aim(NaN)||ThreeKnocks.aim(42.5)'),'range is bounded and integral');
check(!shine(g).ok&&act(g,'clock').ok&&!shine(g).ok&&view(g).stage===1,'miss and wrong angle are recoverable');
check(run('ThreeKnocks.aim(30)')&&shine(g).ok&&view(g).aim===24,'tolerant beam snaps to surface');
check(view(g).twist==='dry'&&view(g).target==='window'&&!act(g,'cat').ok&&act(g,'window').ok,'read reversed ink in glass');
check(!run('ThreeKnocks.choose("__proto__")')&&run('ThreeKnocks.choose("window")')&&!run('ThreeKnocks.choose("cat")'),'one explicit landing');
check(run('ThreeKnocks.refold()&&ThreeKnocks.choose("cat")')&&view(g).count===2&&view(g).ending==='cat','choose again without replaying the search');
check(run('ThreeKnocks.replay()')&&view(g).stage===0&&view(g).count===2,'can listen to a new defense');
same(JSON.parse(g.storage.get('tangping_three_knocks')).sort(),['cat','window'],'bounded collection');
check(run('before==='+fields)&&!run('StoryKnowledge.canReveal(55)'),'no rewards, no acknowledgements, no spoiler flag, old collections unchanged');
act(g,'lamp');act(g,'window');
const pending=plain(g,'ThreeKnocks.serialize()');
check(run('ThreeKnocks.view("cat").reading&&!ThreeKnocks.view("forged").reading'),'revisit known pages only');
run('ThreeKnocks.view().heard.hp=0;ThreeKnocks.serialize().heard.lane=2;ThreeKnocks.view().notes[0]=2;');
same(plain(g,'ThreeKnocks.serialize()'),pending,'the player-held signal is not shared with a returned copy');
run('HiddenSecrets.init()');
check(view(g).stage===0&&view(g).count===2,'new night resets the current story only');

const cases=[
  ['even','G.wave=1','',1,[1,2,1],'dry','window'],
  ['rain','G.doors[2].hp=180','',2,[2,1,0],'damp','cat'],
  ['broken wind','G.doors[1].hp=250','G.doors[0].broken=true',1,[1,2,1],'draft','lamp'],
  ['repaired','G.doors[0].broken=true','G.doors[0].broken=false',0,[0,1,2],'mended','door'],
  ['transition','G.wave=2','G.state="wave";G.wave=3',2,[2,1,0],'later','clock'],
  ['resuming','G.wave=2;G.resumeWave=true','G.state="wave";G.resumeWave=false',1,[1,2,1],'later','clock'],
];
for(const [name,setup,alter,lane,notes,twist,target] of cases){
  const game=create();
  game.run(setup);act(game,'lamp');
  const heard=view(game).heard;
  check(heard.lane===lane,name+' focus lane');same(view(game).notes,notes,name+' sound/caption');
  if(alter)game.run(alter);
  act(game,['window','clock','door'][lane]);
  check(shine(game).ok&&view(game).twist===twist&&view(game).target===target,name+' unfold route');
  same(view(game).heard,heard,name+' live change never destroys the puzzle');
  const seen=view(game).seen;
  game.run('G.doors[2].broken=true;G.wave=10;G.state="build"');
  same(view(game).seen,seen,'second reading pinned');
  check(act(game,target).ok&&game.run('ThreeKnocks.choose("cat")'),name+' can reach end without forced delay');
}

// Resume with a real capture; mid-attack reload is a preparation, not an
// invitation to play a previous sound or to trust data from a saved prompt.
const source=create();
source.run('G.wave=3;G.state="wave";HiddenSecrets.interact("clock");HiddenSecrets.interact("window");HiddenSecrets.interact("clock");RainPrints.inspect("cat");NightLedger.inspect("window");');
for(const action of ['ThreeKnocks.inspect("lamp")','ThreeKnocks.aim(79)','ThreeKnocks.shine()','ThreeKnocks.inspect("window")','ThreeKnocks.choose("window")']){
  source.run(action);
  const save=plain(source,'SaveSystem.capture()'),other=create(7);
  other.run('newGame('+JSON.stringify(save)+')');
  same(view(source),view(other),'real restore after '+action);
  check(other.run('G.resumeWave&&G.wave===3&&G.state==="build"&&HiddenSecrets.view().found===1&&RainPrints.view().step===1&&NightLedger.view().stage===1'),'old progress and re-preparation preserved');
}
check(view(source).ending==='window','save sequence exercised a complete story');
const legacy=plain(source,'SaveSystem.capture()');
delete legacy.run.hiddenSecrets.knocks;legacy.run.hiddenSecrets.version=3;
const earlier=create(5);
earlier.run('newGame('+JSON.stringify(legacy)+')');
check(view(earlier).stage===0&&view(earlier).count===0&&earlier.run('NightLedger.view().stage===1'),'old schema 7 continues normally');
source.run('newGame('+JSON.stringify(legacy)+')');
check(view(source).stage===0&&view(source).count===1,'old slot does not erase newer collection');
const corrupt=create(777);
corrupt.storage.set('tangping_three_knocks','broken storage');
const good={wave:1,lane:0,hp:100,phase:'build'};
for(const [input,stage] of [
  [null,0],[{version:5,heard:good,found:['cat']},0],
  [{version:1,found:['<img>','toString'],heard:{...good,lane:3}},0],
  [{version:1,heard:{...good,wave:-1}},0],
  [{version:1,heard:{...good,hp:101}},0],
  [{version:1,heard:good,aim:104,seen:good,opened:true},1],
  [{version:1,heard:good,aim:85,seen:good,opened:true},1],
  [{version:1,heard:good,aim:24,seen:{...good,phase:'abc'}},1],
  [{version:1,heard:good,aim:24,seen:good,opened:'yes',ending:'window'},2],
  [{version:1,heard:good,aim:24,seen:good,opened:true,ending:'fake',notes:['malicious']},3],
]){
  corrupt.run('HiddenSecrets.init({knocks:'+JSON.stringify(input)+'})');
  check(view(corrupt).stage===stage&&view(corrupt).count===0&&!JSON.stringify(view(corrupt)).includes('malicious'),'malformed note never supplies text or a solution');
}
corrupt.run('G.experience="combat"');
check(!corrupt.run('ThreeKnocks.current()||ThreeKnocks.view()||ThreeKnocks.inspect("lamp")||ThreeKnocks.aim(24)||ThreeKnocks.choose("window")||ThreeKnocks.shine()||ThreeKnocks.replay()||ThreeKnocks.refold()'),'combat stays inert');
corrupt.run('G.experience="story";G.over=true');
check(!corrupt.run('ThreeKnocks.view()||ThreeKnocks.choose("window")'),'finished game stays inert');
const denied=create(101);
denied.run('localStorage.setItem=localStorage.getItem=()=>{throw Error("denied")};HiddenSecrets.init();ThreeKnocks.inspect("lamp");ThreeKnocks.aim(24);ThreeKnocks.shine();ThreeKnocks.inspect("window");ThreeKnocks.choose("cat");HiddenSecrets.init()');
check(view(denied).count===1,'storage denied: in-memory fallback');
for(const game of games)assert.deepEqual(game.errors,[]);
console.log('Three knocks: '+checks+' checks passed');
