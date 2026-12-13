// Build first. Confirm that stable HUD refreshes do not rewrite controls and
// that values still respond to changes and recreated DOM nodes. No FPS gate.
require('./browser-env');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');

async function verify(browser,phone) {
  const page = await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const tap=s=>phone?page.locator(s).tap():page.locator(s).click();
  const stable=async()=>{
    const counts=await page.evaluate(()=>{
      const roots=['hud','buildBar','skillBar','phoneControls'].map(id=>$(id)).filter(Boolean);
      updateHUD(.1);
      const obs=new MutationObserver(()=>{});
      for(const el of roots)obs.observe(el,{attributes:true,childList:true,subtree:true,characterData:true});
      for(let n=0;n<120;n++)updateHUD(.1);
      const log={};
      for(const change of obs.takeRecords()){
        const key=(change.target.id||change.target.className||change.target.tagName)+'/'+(change.attributeName||change.type);
        log[key]=(log[key]||0)+1;
      }
      obs.disconnect();return log;
    });
    assert.deepEqual(counts,{},'unchanged HUD must not mutate the DOM');
  };
  try{
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await tap('[data-experience="combat"]');await tap(phone?'#phoneMenuStart':'#btnStart');await tap('#tutorialSkip');
    await page.waitForFunction(()=>G&&!paused);
    const load=await page.evaluate(()=>{
      paused=true;G.prepTimer=G.prepTotal=34;hudT=0;updateHUD(.1);
      G.gold=G.power=G.souls=500000;G.wave=25;G.state='wave';
      for(let i=0;i<40&&G.buildings.length<32;i++){
        const x=i%8,y=Math.floor(i/8);
        if(!inBed(x,y))tryBuild(BUILD_KEYS[G.buildings.length%BUILD_KEYS.length],x,y);
      }
      for(let n=0;n<95;n++)spawnEnemy('grunt',G.wave,n%3);
      selected=null;selectedBuildKey=null;G.tipTimer=0;
      G.gold=0;G.skills.freeze=3.01;updateHUD(.1);
      return [G.buildings.length,G.enemies.length,$('buildBar').children.length,$('skillBar').children.length];
    });
    assert.deepEqual(load,[32,95,16,6]);
    await stable();
    const turret=page.locator('#buildBar [data-k="turret"]');
    const freeze=page.locator('#skillBar [data-k="freeze"]');
    assert.match(await turret.getAttribute('class'),/\bno\b/);
    assert.equal(await freeze.locator('.scd').textContent(),'4');
    if(phone){
      await tap('#phoneBuild');await stable();
      assert.ok(await page.locator('[data-build="turret"]').isDisabled());
    }
    const count=await page.evaluate(()=>{
      G.gold=800;G.power=247;G.souls=51;G.skills.freeze=.1;
      G.trialId=POSTGAME_TRIALS.find(t=>t.noSkills).id;
      selectedBuildKey='turret';G.doors[2].broken=true;G.doors[2].hp=0;
      buildBuildBar();buildSkillBar();updateHUD(.1);
      return G.buildings.filter(b=>b.type==='turret').length;
    });
    assert.equal(await page.locator('#hudGold').textContent(),'800');
    assert.equal(await page.locator('#hudPower').textContent(),'247');
    assert.equal(await page.locator('#hudSouls').textContent(),'51');
    assert.equal(await page.locator('#hudBroken').textContent(),'破1');
    assert.equal(await turret.getAttribute('aria-pressed'),'true');
    assert.equal(await turret.locator('.cnt').textContent(),String(count));
    assert.equal(await freeze.locator('.scd').textContent(),'1');
    assert.match(await freeze.getAttribute('title'),/封印/);
    if(phone){
      assert.equal(await page.locator('[data-build="turret"]').getAttribute('aria-pressed'),'true');
      assert.ok(await page.locator('[data-build="turret"]').isEnabled());
      assert.equal(await page.locator('#phoneThreat').getAttribute('data-danger'),'true');
      await tap('#phoneSheetClose');await tap('#phoneSkills');
      assert.match(await page.locator('[data-skill="freeze"] em').textContent(),/封印/);
      assert.ok(await page.locator('[data-skill="freeze"]').isDisabled());
      await stable();
    }
    await page.evaluate(()=>{
      G.trialId=null;G.doors[2].broken=false;G.doors[2].hp=G.doors[2].maxHp;
      selectedBuildKey=null;G.skills.freeze=0;updateHUD(.1);
    });
    assert.equal(await turret.getAttribute('aria-pressed'),'false');
    assert.equal(await freeze.locator('.scd').textContent(),'');
    assert.doesNotMatch(await freeze.getAttribute('title'),/封印/);
    if(phone){
      assert.equal(await page.locator('[data-skill="freeze"] em').textContent(),'可使用');
      assert.ok(await page.locator('[data-skill="freeze"]').isEnabled());
      assert.equal(await page.locator('#phoneThreat').getAttribute('data-danger'),'false');
      assert.equal(await page.locator('#phonePause').getAttribute('aria-pressed'),'true');
      const alert=await page.evaluate(()=>{
        const state=()=>{TouchControls.update();return $('phoneThreat').dataset.danger;};
        G.bed.hp=G.bed.maxHp*.29;const low=state();G.bed.hp=G.bed.maxHp;const healed=state();
        const b=spawnEnemy('machine',G.wave,1);BossEncounters.plan(b);
        const casting=state();b.dead=true;return [low,healed,casting,state()];
      });
      assert.deepEqual(alert,['true','false','true','false']);
    }
    await stable();
    assert.deepEqual(errors,[]);
    console.log((phone?'Portrait':'Desktop')+': unchanged HUD, affordability, cooldowns, warnings and rebuilt controls passed.');
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const phone of [false,true])await verify(browser,phone);}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
