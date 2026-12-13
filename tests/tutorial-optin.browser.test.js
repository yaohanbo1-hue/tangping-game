// node build.js first. Fresh Chromium profiles and the real two offline entry
// points. Only the inventory and instant victory/loss transitions are fixtures.
require('./browser-env');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const dir=path.resolve(process.argv[2]||path.join(__dirname,'..'));
async function run(browser,phone){
  const p=await browser.newPage({offline:true,viewport:phone?{width:390,height:844}:{width:1440,height:900},
    hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
  p.setDefaultTimeout(7500);
  const start=phone?'#phoneMenuStart':'#btnStart',resume=phone?'#phoneMenuContinue':'#btnContinue';
  const errors=[],tap=s=>phone?p.locator(s).tap():p.locator(s).click();
  const press=key=>p.keyboard.press(key);
  const state=()=>p.evaluate(()=>({
    game:[G.runStamp,G.state,G.over,G.wave,G.prepTimer,G.gold,G.power,G.souls,G.experience,G.mode,G.diffKey,G.trialId],
    ledger:[META.gold,META.inv,META.equipped,META.storySeen,META.endingIds,META.runs,META.runHistory],
    settings:[menuExperience,menuDiff,menuMode,selectedTrial,StoryFlow.playback,Music.volume,SFX.volume,Accessibility.textSize],
    slots:[0,1,2,3].map(i=>SaveSystem._slotRaw(i))
  }));
  p.on('pageerror',e=>errors.push(e.message));
  let stage='boot';
  const ask=async trigger=>{
    const before=await state();
    await tap(trigger);
    await p.locator('#tutorialOverlay[data-phase="ask"]').waitFor();
    assert.equal(await p.locator('#tutorialTitle').innerText(),'需要新手引导吗？');
    assert.equal(await p.locator('#tutorialSkip').innerText(),'跳过引导');
    assert.equal(await p.locator('#tutorialNext').innerText(),'开始引导');
    assert.ok(await p.evaluate(()=>paused&&$('overlay').inert&&document.activeElement.id==='tutorialNext'));
    assert.equal(await p.locator('#tutorialOverlay').count(),1);
    // No fee, save erasure, progress, setting mutation, re-entry or hotkeys.
    await p.evaluate(()=>{$('btnStart')?.click();$('btnContinue')?.click()});
    for(const key of ['p','s','w','k','b'])await press(key);
    assert.deepEqual(await state(),before,stage+' remains uncommitted');
    return before;
  };
  const checkRun=async (experience,diff,mode,trial=null)=>{
    await p.waitForFunction(()=>!paused&&!G.over&&$('overlay').style.display==='none');
    assert.deepEqual(await p.evaluate(()=>[G.wave,G.state,G.experience,G.diffKey,G.mode,G.trialId,
      !!currentStory,!!_firstRunSession,$('overlay').inert,$('tutorialOverlay').style.display]),
      [0,'build',experience,diff,mode,trial,false,false,false,'none'],stage);
    assert.equal(await p.evaluate(()=>G.loopErrors||0),0);
    assert.deepEqual(errors,[]);
  };
  try{
    await p.goto(pathToFileURL(path.join(dir,phone?'shoudengren.html':'index.html')).href);
    // A player who has already seen the previous edition must also be asked.
    await p.evaluate(()=>{localStorage.setItem('tangping_tutorial_v1','1');StoryFlow.setPlayback(false);
      META.gold=4100;META.inv={startGold:3};META.equipped=['startGold'];saveMeta();updateMenu()});
    await tap('[data-experience="combat"]');await tap('[data-m="unlimited"]');await tap('[data-d="admin"]');
    stage='paid cancel';
    const untouched=await ask(start);
    assert.match(await p.locator('#tutorialTip').innerText(),/纯战斗模式.*管理员.*无限.*2000/);
    await press('Escape');assert.deepEqual(await state(),untouched);
    assert.equal(await p.evaluate(()=>document.activeElement.id),start.slice(1));
    await ask(start);await tap('#tutorialNext');await tap('#tutorialCancel');
    assert.deepEqual(await state(),untouched);
    stage='paid start exactly once';
    await ask(start);
    if(phone)await tap('#tutorialSkip');
    else{await press('Shift+Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'tutorialSkip');await press('Space')}
    await p.evaluate(()=>{$('tutorialSkip').click();$('tutorialNext').click();$('btnStart')?.click()});
    await checkRun('combat','admin','unlimited');
    assert.deepEqual(await p.evaluate(()=>[META.gold,META.inv.startGold,G.gold>=2000,StoryFlow.playback]),[2100,2,true,false]);
    await tap(phone?'#phonePause':'#btnPause');
    if(phone){await tap('#phoneMore');await tap('[data-panel="savePanel"]');}else await tap('#btnSave');
    await tap('[data-save="1"]');await tap('#saveClose');await press('s');
    const stored=(await state()).slots;assert.ok(stored[0]&&stored[1]);
    await p.evaluate(()=>localStorage.removeItem('tangping_tutorial_v1'));
    stage='cancel keeps autosave';
    await p.reload();await p.locator(resume).waitFor();
    await ask(start);await tap('#tutorialNext');await tap('#tutorialNext');await tap('#tutorialPrev');
    assert.equal(await p.locator('#tutorialCount').textContent(),'01 / 05');
    await press('Escape');assert.deepEqual((await state()).slots,stored);
    for(const manual of [false,true]){
      stage=manual?'manual load':'continue';
      if(manual){await p.reload();await tap('#btnSaveMgr');await tap('[data-load="1"]')}
      else if(phone)await tap(resume);
      else{await p.locator(resume).focus();await press('Enter')}
      await checkRun('combat','admin','unlimited');
      assert.deepEqual((await state()).slots,stored,'read-only load');
      assert.deepEqual(await p.evaluate(()=>[META.gold,META.inv.startGold]),[2100,2]);
    }
    stage='another fresh game, all five pages';
    await p.reload();await tap('[data-experience="story"]');await tap('[data-d="hard"]');
    const second=await ask(start);
    if(phone)await tap('#tutorialNext');else await p.locator('#tutorialNext').dblclick();
    for(let i=1;i<=5;i++){
      assert.equal(await p.locator('#tutorialCount').textContent(),'0'+i+' / 05');
      assert.deepEqual(await state(),second,'merely reading page '+i);
      if(phone)await tap('#tutorialNext');else await press(i%2?'Enter':'Space');
    }
    await checkRun('story','hard','limited');
    assert.deepEqual(await p.evaluate(()=>[META.gold,META.inv.startGold,StoryFlow.playback]),[2100,1,false]);
    assert.equal((await state()).slots[0],null);assert.equal((await state()).slots[1],stored[1]);
    stage='help during W1 opening';
    // Start the ordinary first wave in the same event as opening Help. This
    // puts the real 800 ms story cue inside the replay without a timing race.
    if(phone){await tap('#phoneMore');await tap('[data-panel="helpPanel"]');}
    else await tap('#btnHelp');
    await p.evaluate(held=>{
      StoryFlow.setPlayback(true);
      $('btnReplayTutorial').addEventListener('click',()=>{
        paused=held; Cmd.skipPrep();
      },{capture:true,once:true});
    },phone);
    await tap('#btnReplayTutorial');
    await p.waitForFunction(()=>currentStory?.wave===1||storyQueue.some(scene=>scene.wave===1));
    assert.ok(await p.evaluate(()=>paused&&!currentStory&&storyQueue.length===1&&
      document.activeElement.id==='tutorialNext'&&!$('storyMedia').querySelector('video')));
    const t=await p.evaluate(()=>G.waveTime);
    if(phone)await tap('#tutorialSkip');else await press('Escape');
    await p.waitForFunction(()=>currentStory?.wave===1&&document.activeElement.id==='storyText');
    assert.ok(await p.evaluate(t=>G.waveTime===t&&paused&&!storyQueue.length&&
      $('storyDialog').dataset.inputLocked==='true',t));
    await tap('#storySkip');
    assert.equal(await p.evaluate(()=>paused),phone,'automatic/manual pause after Help to story handoff');
    await tap('#helpClose');
    await p.evaluate(()=>StoryFlow.setPlayback(false));
    stage='ordinary replay';
    await p.waitForFunction(()=>!startRun._busy);
    await p.evaluate(()=>{G.wave=60;gameWin()});
    const result=await ask('#restartCombat');
    await press('Escape');await p.locator('#restartCombat').waitFor();
    assert.deepEqual(await state(),result,'cancel returns to the same win');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'restartCombat');
    await ask('#restartCombat');await tap('#tutorialSkip');await checkRun('story','hard','limited');
    await p.waitForFunction(()=>!startRun._busy);
    await p.evaluate(()=>{G.wave=60;gameWin()});await tap('#toMenu2');
    stage='fresh trial and one-click retry';
    await tap('[data-m="unlimited"]');await tap('[data-d="hell"]');await tap('[data-experience="combat"]');
    await tap('#btnTrials');await tap('[data-trial="sealed_arts"]');
    const trial=await ask('#trialStart');
    await tap('#tutorialCancel');assert.deepEqual(await state(),trial);
    await ask('#trialStart');await tap('#tutorialSkip');
    await checkRun('combat','hell','limited','sealed_arts');
    await p.evaluate(()=>gameOver());await tap('#retryTrial');
    await checkRun('combat','hell','limited','sealed_arts');
    console.log((phone?'touch':'desktop')+': paid cancel/commit, second fresh run, 5 pages, old preference, auto/manual saves, delayed Help cue, win replay & trial retry passed.');
  }catch(e){console.error({phone,stage});throw e}finally{await p.close()}
}
(async()=>{const browser=await chromium.launch();try{for(const phone of [false,true])await run(browser,phone)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
