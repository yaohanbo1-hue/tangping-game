// Full-screen interstitials never hide a running simulation or a reply.
const assert=require('node:assert/strict'), {createGame}=require('./runtime');
let count=0;
for (const wave of [15,30,45,49]) for (const manual of [true,false]) for (const mode of ['on','off','combat','toggle','new']) {
  const g=createGame(150),r=code=>g.run(code),label=[wave,manual,mode].join('/');
  r(`newGame();initDreamUI();QuestSystem._s.idx=4;QuestSystem._ch('q5').done=true;
    G.wave=${wave-1};G.experience='${mode==='combat'?'combat':'story'}';
    StoryFlow.setPlayback(${mode!=='off'});paused=${manual};startWave();
    globalThis.covered=()=>['fourthWallOverlay','deepDreamTransition'].some(id=>$(id).style.display==='flex');
    globalThis.locked=()=>$('storyDialog').dataset.inputLocked==='true'`);
  const silent=mode==='off'||mode==='combat';
  g.advance(790);
  assert.equal(r('covered()'),!silent,label+' entrance');
  assert.equal(r('locked()'),!silent,label+' keyboard');
  assert.equal(r('paused'),!silent||manual,label+' pause');
  if(mode==='toggle')r('StoryFlow.setPlayback(false)');
  if(mode==='new')r('newGame();paused=false');
  if(mode==='on'&&wave!==49){
    g.advance(10);
    assert.ok(r('currentStory?.wave==='+wave+' && !covered() && locked() && paused'),label+' prompt owns the exact 800 ms handoff');
    g.advance(5000);
    assert.ok(r('currentStory?.wave==='+wave+' && !covered() && paused'),label+' no stale release');
    r("while(currentStory) $('storySkip').onclick()");
  }else if(mode==='on'){
    g.advance(2209);assert.ok(r('covered() && paused && locked()'),label+' 2999 ms');
    g.advance(1);assert.ok(r('!covered() && !locked()'),label+' 3000 ms');
  }
  g.advance(6400);
  assert.ok(r('!covered() && !locked() && !currentStory'),label+' no stale panels');
  assert.equal(r('paused'),mode==='new'?false:manual,label+' original pause');
  assert.deepEqual(g.errors,[],label);count++;
}
console.log(count+' fullscreen transitions passed: W15/30/45/49, playing/manual, story/off/combat/disable/new.');
