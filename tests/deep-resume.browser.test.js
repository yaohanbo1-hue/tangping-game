// node build.js && node tests/deep-resume.browser.test.js
// The fixture skips combat only. Start, autosave, Continue and manual loads use
// the normal game paths in disposable contexts, never player profiles.
require('./browser-env');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function check(browser, touch) {
  const name = touch ? 'touch' : 'desktop';
  const page = await browser.newPage({
    viewport:touch ? {width:390,height:844} : {width:1440,height:900},
    isMobile:touch, hasTouch:touch
  });
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(7500);
  const press = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
  const inspect = () => page.evaluate(()=>({
    wave:G.wave, blocked:!!_deepTransTimer || $('deepDreamTransition').style.display==='flex'
      || $('storyDialog').dataset.inputLocked==='true',
    paused, entries:DreamDiary.getEntries('deep').length,
    depth:DreamSound._ambientDepth, voices:SFX.stats().buses.ambience,
    dots:$('deepBanner').querySelectorAll('.db-dot.on').length,
    visible:getComputedStyle($('deepBanner')).display!=='none',
    tint:$('deepDreamOverlay').classList.contains('on')
  }));
  try {
    const file = touch ? 'shoudengren.html' : 'index.html';
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',file)).href);
    await press('[data-experience="story"]');
    await press(touch ? '#phoneMenuStart' : '#btnStart');
    await press('#tutorialSkip');
    await page.waitForFunction(()=>G?.experience==='story' && !paused && $('overlay').style.display!=='flex');
    const slots = () => page.evaluate(()=>[0,1,2].map(i=>localStorage.getItem(SaveSystem.KEY(i))));
    await page.evaluate(()=>{
      paused=true;
      saveGame(2); // shallow
      StoryFlow.setPlayback(false);
      QuestSystem._s.idx=4; QuestSystem._ch('q5').done=true;
      G.wave=14;
      for(let i=0;i<2;i++) {
        startWave(); G.spawnQueue=[]; G.bossQueue=[]; G.enemies=[];
        updateWave(1/60); // real end-of-wave autosave
        if(!i) saveGame(1);
      }
      StoryFlow.setPlayback(true);
    });
    const before = await slots();
    assert.deepEqual(before.map(raw=>JSON.parse(raw).run.wave), [16,15,0]);
    await page.reload();
    await press(touch ? '#phoneMenuContinue' : '#btnContinue');
    await page.waitForFunction(()=>G.wave===16 && $('overlay').style.display!=='flex');
    const actual = await inspect();
    console.log(name,'Continue',actual);
    const expected = {wave:16,blocked:false,paused:false,entries:1,depth:1,voices:1,dots:3,visible:true,tint:true};
    assert.deepEqual(actual,expected,'Continue: progress, audio and control are restored without replay');
    for(const slot of [1,2]) {
      if(touch) { await press('#phoneMore'); await press('[data-panel="savePanel"]'); }
      else await page.keyboard.press('k');
      const button = '[data-load="'+slot+'"]';
      await press(button); await press(button);
      await page.waitForFunction(w=>G.wave===w,slot===1 ? 15 : 0);
      const state = await inspect();
      if(slot===1) assert.deepEqual(state,{...expected,wave:15,dots:2},'manual: correct depth');
      else {
        // Hidden nodes may retain their last text, but no stale banner or tint may be visible.
        delete state.dots;
        assert.deepEqual(state,{wave:0,blocked:false,paused:false,entries:0,depth:0,voices:0,visible:false,tint:false},'manual: shallow save');
      }
    }
    assert.deepEqual(await slots(),before,'loads do not overwrite any slot');
    assert.deepEqual(errors,[]);
    console.log(name,'W16 Continue → W15 manual → shallow save: OK');
  } finally { await page.close(); }
}
(async()=>{
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
  try { await check(browser,false); await check(browser,true); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
