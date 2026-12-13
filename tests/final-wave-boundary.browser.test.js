// Run after node build.js. Only isolated file:// contexts, synthetic battle
// setup, real final timer, keyboard, visible UI controls and autosave/reload.
require('./browser-env');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');

async function exercise(browser, phone, endless) {
  const page=await browser.newPage({viewport:phone ? {width:390,height:844} : {width:1440,height:900},
    isMobile:phone,hasTouch:phone});
  page.setDefaultTimeout(12000);
  const errors=[], videos=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().includes('/assets/story-original/'))videos.push(r.url());});
  const press=selector=>phone?page.locator(selector).tap():page.locator(selector).click();
  const mode=endless?'unlimited':'limited';
  try {
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await press('[data-experience="combat"]');
    await press('#modeCards [data-m="'+mode+'"]');
    await press(phone?'#phoneMenuStart':'#btnStart');await press('#tutorialSkip');
    await page.waitForFunction(mode=>G?.experience==='combat'&&G.mode===mode&&!paused,mode);
    const observed=await page.evaluate(endless=>{
      SFX.on=false;Music.setEnabled(false);paused=true;
      G.wave=59;G.gold=150;saveGame(0);hudT=0;updateHUD(1);
      const enabled=!$('btnSkip2').disabled;
      startWave();G.spawnQueue=[];G.bossQueue=[];
      const boss=spawnEnemy('final',G.wave,1);
      const bar=$('bossBar');updateBossBar();const idle=bar.dataset.casting;
      BossEncounters.plan(boss);updateBossBar();
      const casting=bar.dataset.casting, name=bar.dataset.boss;
      if(endless)spawnEnemy('grunt',G.wave,2);
      killEnemy(boss);
      for(let n=0;n<22;n++){statFrame++;step(1/60);}
      hudT=0;updateHUD(1);
      // Send a real bound Space event synchronously inside the old 900ms gap.
      document.activeElement.blur();
      window.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',bubbles:true,cancelable:true}));
      return {enabled,idle,casting,name,removed:!('casting'in bar.dataset||'boss'in bar.dataset),
        primary:$('btnSkip').style.display,disabled:$('btnSkip2').disabled,wave:G.wave,state:G.state,
        auto:loadSave(0).run.wave};
    },endless);
    assert.deepEqual(observed,{enabled:true,idle:'false',casting:'true',name:'final',removed:true,
      primary:'none',disabled:true,wave:60,state:'wave',auto:59});
    if(endless){
      await page.waitForFunction(()=>G.finalTransition?.ready);
      assert.ok(await page.evaluate(()=>G.state==='wave'&&!G.over&&!G.cleared&&G.enemies.some(e=>!e.dead)));
      if(phone){
        await press('#phoneMore');
        assert.ok(await page.locator('[data-native="skip"]').isDisabled());
        await press('#phoneSheetClose');
      }
      const ready=await page.evaluate(()=>{
        for(let i=0;i<10 && G.state==='wave';i++) {
          G.enemies.slice().forEach(e=>killEnemy(e));updateEnemies(1/60);updateWave(1/60);
        }
        hudT=0;updateHUD(1);TouchControls.update();
        const file=loadSave(0);
        return [G.state,G.wave,G.prepTimer,G.prepTotal,G.cleared,file.run.prepTimer,
          file.progress.stats.cleared,$('btnSkip2').disabled,META.runs];
      });
      assert.deepEqual(ready,['build',60,25,25,1,25,1,false,0]);
      if(phone)await press('#phoneMore');
      const gold=await page.evaluate(()=>G.gold);
      await press(phone?'[data-native="skip"]':'#btnSkip2');
      assert.deepEqual(await page.evaluate(()=>[G.state,G.wave,G.waveStartGold]),['wave',61,gold+75]);
      await page.keyboard.press('s');
      await page.reload();
      await press(phone?'#phoneMenuContinue':'#btnContinue');
      await page.waitForFunction(()=>G?.resumeWave && G.state==='build');
      const replay=await page.evaluate(()=>{
        paused=true;hudT=0;updateHUD(1);TouchControls.update();
        return [G.wave,G.cleared,G.gold,$('btnSkip2').disabled];
      });
      assert.deepEqual(replay,[61,1,gold+75,false]);
      if(phone)await press('#phoneMore');
      await press(phone?'[data-native="skip"]':'#btnSkip2');
      assert.deepEqual(await page.evaluate(()=>[G.wave,G.waveStartGold,G.cleared]),[61,gold+75,1]);
    }else{
      await page.waitForFunction(()=>G.over && G.state==='win');
      assert.match(await page.locator('#overlay .sub').first().textContent(),/第 60 波通关/);
      await page.keyboard.press('Space');
      assert.deepEqual(await page.evaluate(()=>[G.wave,META.runs,META.runHistory.length,loadSave(0)]),[60,1,1,null]);
    }
    assert.equal(await page.evaluate(()=>G.loopErrors||0),0);
    assert.deepEqual(videos,[]);
    assert.deepEqual(errors,[]);
    console.log((phone?'Portrait':'Desktop')+' '+mode+': pending, boss cue, settlement and controls passed.');
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try {
    for(const phone of [false,true])for(const endless of [false,true])await exercise(browser,phone,endless);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
