// Build first (node build.js). Only fresh, disposable Chromium contexts are used.
// Setup fixes the wave and freezes clocks; start, summon, reload and resume use
// actual controls. No animation-frame or storage changes escape the test page.
require('./browser-env');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');

async function run(browser, phone) {
  const page = await browser.newPage({viewport:phone ? {width:390,height:844} : {width:1440,height:900},
    isMobile:phone, hasTouch:phone});
  const errors = [], videos = [];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{ if (r.url().includes('/assets/story-original/')) videos.push(r.url()); });
  const tap = selector => phone ? page.locator(selector).tap() : page.locator(selector).click();
  const summon = async () => {
    if (phone) await tap('#phoneMore');
    await tap(phone ? '[data-native="skip"]' : '#btnSkip');
    await page.waitForFunction(()=>G.state==='wave');
  };
  try {
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await tap('[data-experience="combat"]');
    await tap(phone ? '#phoneMenuStart' : '#btnStart');await tap('#tutorialSkip');
    await page.waitForFunction(()=>G && G.experience==='combat' && !paused);
    await page.evaluate(()=>{
      paused=true;SFX.on=false;Music.setEnabled(false);
      G.wave=4;G.gold=150;G.prepTotal=G.prepTimer=34;hudT=0;updateHUD(1);
    });
    await summon();
    const original=await page.evaluate(()=>({wave:G.wave,gold:G.waveStartGold,mode:G.experience}));
    assert.deepEqual(original,{wave:5,gold:252,mode:'combat'});
    await page.keyboard.press('s');
    assert.equal(await page.evaluate(()=>loadSave()?.run?.state),'wave');
    await page.reload();
    await tap(phone?'#phoneMenuContinue':'#btnContinue');
    await page.waitForFunction(()=>G?.resumeWave && G.state==='build');
    const beforeRetry=await page.evaluate(()=>{
      paused=true;hudT=0;updateHUD(1);
      return {gold:G.gold,wave:G.wave,mode:G.experience,timer:G.prepTimer,
        rate:$('hudRate').textContent, power:$('hudNet').textContent};
    });
    assert.equal(beforeRetry.gold,original.gold);
    assert.equal(beforeRetry.mode,original.mode);
    assert.equal(beforeRetry.wave,original.wave);
    assert.ok(beforeRetry.timer>0);
    assert.equal(beforeRetry.rate,'+0/s');
    assert.equal(beforeRetry.power,'+0/s');
    assert.equal(await page.locator('#forecastTitle').textContent(),'重开 · 第 5 波');
    assert.match(await page.locator('#forecastEnemies').textContent(),/BOSS/);
    assert.match(await page.locator('#btnSkip').getAttribute('title'),/重开/);
    if(phone) {
      assert.match(await page.locator('#phoneThreat').textContent(),/重开第 5 波.*梦魇领主/);
      await tap('#phoneMore');
      assert.match(await page.locator('[data-native="skip"]').textContent(),/无额外金币/);
      await tap('#phoneSheetClose');
    }
    await summon();
    assert.deepEqual(await page.evaluate(()=>({wave:G.wave,gold:G.waveStartGold,mode:G.experience})),original);
    assert.deepEqual(videos,[],'pure combat does not request story videos');

    if(phone) {
      const stable=await page.evaluate(()=>{
        const map=$('phoneRoomMap');
        TouchControls.update();
        const obs=new MutationObserver(()=>{});
        obs.observe(map,{attributes:true,childList:true,subtree:true,characterData:true});
        for(let i=0;i<120;i++) TouchControls.update();
        const mutations=obs.takeRecords().length;
        obs.disconnect();
        return {cells:map.querySelectorAll('[data-room-cell]').length,mutations};
      });
      assert.deepEqual(stable,{cells:40,mutations:0},'an unchanged portrait board must not rewrite 40 buttons');
      const tile=page.locator('[data-room-cell][data-col="0"][data-row="0"]');
      assert.ok(await tile.isDisabled());
      await tap('#phoneBuild');await tap('[data-build="turret"]');
      assert.ok(await tile.isEnabled());
      assert.match(await tile.getAttribute('aria-label'),/建造/);
      await tile.tap();
      assert.equal(await page.evaluate(()=>G.grid[0]?.type),'turret');
      assert.equal(await tile.getAttribute('data-occupied'),'building');
      await tile.tap();
      assert.equal(await tile.getAttribute('aria-pressed'),'true');
      await page.evaluate(()=>{G.grid[0].hp=1;TouchControls.update();});
      assert.match(await tile.getAttribute('aria-label'),/生命危急/);
      await page.evaluate(()=>{G.grid[0].hp=G.grid[0].maxHp;TouchControls.update();});
      assert.equal(await tile.getAttribute('data-critical'),'false');
      await tap('#dDismiss');
      const warnings=await page.evaluate(()=>{
        const a=spawnEnemy('lord',40,0), b=spawnEnemy('machine',40,1);
        function read() {
          TouchControls.update();updateBossBar();
          return {label:$('phoneThreat').textContent,bar:$('bbName').textContent};
        }
        BossEncounters.plan(b);
        const single=read();
        BossEncounters.plan(a);a.encounter.cast.left=1.6;b.encounter.cast.left=.6;
        G.skills.freeze=5;const two=read();
        G.skills.freeze=0;G.trialId=POSTGAME_TRIALS.find(t=>t.noSkills).id;
        const sealed=read();
        b.dead=true;const remaining=read();
        return {single,two,sealed,remaining};
      });
      assert.equal(warnings.single.bar,'机械核心');
      assert.match(warnings.single.label,/轨道扫射.*冻结可打断/);
      assert.equal(warnings.two.bar,'机械核心');
      assert.match(warnings.two.label,/轨道扫射.*冻结冷却中/);
      assert.match(warnings.sealed.label,/技能封印/);
      assert.equal(warnings.remaining.bar,'梦魇领主');
    } else {
      // Artificially open a real story dialog inside the first of 15 eligible
      // catch-up substeps. A pause/ending must cancel every outstanding step.
      const counts=await page.evaluate(()=>{
        const raf=window.requestAnimationFrame, original=step, results=[];
        window.requestAnimationFrame=()=>0;
        try {
          for(const trigger of ['story','over']){
            newGame();G.experience='story';StoryFlow.setPlayback(true);
            timeScale=3;simAcc=0;paused=false;
            let calls=0;
            step=()=>{if(++calls===1){if(trigger==='story')showStoryDialog(WAVE_STORY[0]);else G.over=true;}};
            loop(last+100);
            results.push([calls,simAcc,paused||G.over]);
          }
        }finally{step=original;window.requestAnimationFrame=raf;}
        return results;
      });
      assert.deepEqual(counts,[[1,0,true],[1,0,true]]);
    }
    assert.equal(await page.evaluate(()=>G.loopErrors||0),0);
    assert.deepEqual(errors,[]);
    console.log(phone?'Portrait: replay, touch board mutations, controls and boss priority passed.':
      'Desktop: replay, combat-only media isolation and substep interruption passed.');
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try { await run(browser,false);await run(browser,true); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
