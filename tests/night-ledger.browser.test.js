// node build.js && node tests/night-ledger.browser.test.js
// Chromium touch emulation. All story moves, including returns and save/load,
// pass through real DOM controls on the generated single-file build.
require('./browser-env');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {setup}=require('./rain-room.browser.test');
const ledger=async ({journal,hit})=>{
  await journal();await hit('#watchTabRoom');await hit('#watchEnterLedger');
};
const readMarks=page=>page.locator('#ledgerStamps li').evaluateAll(rows=>{
  const keys={'钟':'clock','门边刻痕':'door','折纸猫':'cat','床头灯':'lamp','雨窗':'window'};
  return rows.map(row=>[row.firstElementChild.textContent,keys[row.children[1].textContent]])
    .sort((a,b)=>b[0].localeCompare(a[0])).map(([,key])=>key);
});
async function checkInk(page) {
  const interactive=await page.evaluate(()=>{
    const panel=document.getElementById('ledgerPanel'),stage=document.getElementById('rainStage');
    const presses=[...stage.querySelectorAll('button')].filter(b=>!b.hidden);
    return {
      fits:panel.scrollWidth<=panel.clientWidth+1&&document.querySelector('.rain-layout').scrollWidth<=innerWidth,
      buttons:presses.map(b=>{
        const r=b.getBoundingClientRect(), label=b.firstElementChild.getBoundingClientRect();
        return [b.dataset.rainProp||b.id,r.width,r.height,b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
          b.contains(document.elementFromPoint(label.x+label.width/2,label.y+label.height/2))];
      }),
    };
  });
  assert.ok(interactive.fits&&interactive.buttons.length===6&&interactive.buttons.every(([,w,h,hit,label])=>w>=44&&h>=44&&hit&&label),JSON.stringify(interactive));
}
async function reading(browser,w,h,phone,all,large) {
  const ctx=await setup(browser,w,h,phone,'story',large);
  const {page,hit,snap,prop,finish}=ctx;
  await ledger(ctx);
  await hit('#rainPause');
  const before=await page.evaluate(()=>{
    G.gold=5000;selectBuild('turret');
    globalThis.defense=()=>JSON.stringify([G.buildings.length,G.gold,G.souls,G.prepTimer,G.skills,G.stats,G.storyState,selectedBuildKey,!!selected,paused]);
    return defense();
  });
  await checkInk(page);
  await prop('door');
  assert.equal(await page.evaluate(()=>NightLedger.view().stage),0);
  await hit('#ledgerHint');
  assert.equal(await page.locator('[data-rain-prop][data-hint=true]').count(),2,'the starting choice has two valid targets');
  if(phone)await prop('lamp');
  else {await page.locator('[data-rain-prop=lamp]').focus();await page.keyboard.press('Enter');}
  await prop('clock');
  await checkInk(page);
  const warm=await readMarks(page);
  assert.deepEqual(warm,['door','window','lamp']);
  await prop(warm[2]);await prop(warm[0]);
  assert.equal(await page.locator('#rainDial').textContent(),'03:06');
  assert.equal(await page.locator('#ledgerStamps [data-marked=true]').count(),1);
  await snap('ledger-ink');
  await hit('#ledgerBack');assert.equal(await page.locator('#rainDial').textContent(),'03:07');
  await prop(warm[0]);await hit('#ledgerPin');
  assert.ok(await page.locator('#rainPrintCase').isVisible());
  assert.equal(await page.locator('#rainDial').textContent(),'03:07','real room time was not rewritten');
  assert.equal(await page.evaluate(()=>RainPrints.view().step),0,'separate routes');
  await prop('cat');await hit('#ledgerPin');
  assert.equal(await page.locator('#rainDial').textContent(),'03:06','partial page survives desk switch');
  await hit('#rainReturn');await ledger(ctx);
  assert.ok(await page.evaluate(()=>paused&&NightLedger.view().ink===1&&RainPrints.view().step===1),'manual pause and both activities survive one-tap return');
  await prop(warm[1]);await prop(warm[2]);await prop('cat');
  const end=async id=>{
    assert.ok(await page.locator('.ledger-'+id).isVisible(),'missing art: '+id);
    assert.equal(await page.locator('#rainRoom').getAttribute('data-ending'),id);
    assert.equal(await page.locator('#rainDial').textContent(),'03:07');
    await snap('ledger-'+id);
  };
  await end('cap');
  if(all){
    await hit('#ledgerBack');await prop('window');await end('lantern');
    await hit('#ledgerReplay');await prop('window');await prop('door');
    const cool=await readMarks(page);
    assert.deepEqual(cool,['lamp','cat','clock']);
    for(const p of cool)await prop(p);
    await prop('cat');await end('coat');
    await hit('#ledgerBack');await prop('window');await end('moon');
    await hit('#ledgerReplay');await prop('lamp');
    await hit('#rainBook');await hit('#watchTabFinds');
    assert.equal(await page.locator('[data-ledger-card]:enabled').count(),4);
    assert.equal(await page.locator('#watchFinds article').count(),6);
    await hit('[data-ledger-card="coat"]');
    assert.ok(await page.locator('.ledger-coat').isVisible() && !await page.locator('#ledgerBack').isVisible());
    await hit('#ledgerContinue');
    assert.ok(await page.evaluate(()=>NightLedger.view().stage===1&&NightLedger.view().face==='lamp'),'album did not replace an in-progress page');
  }
  assert.equal(await page.evaluate(()=>defense()),before,'no click-through, spending or story changes');
  await hit('#rainReturn');
  await finish();
}

async function shelf(browser){
  const ctx=await setup(browser,1440,900,false),{page,hit,prop,finish}=ctx;
  await ledger(ctx);await prop('window');await prop('door');await prop('lamp');
  await hit('#rainReturn');await hit('#btnSave');await hit('[data-save="1"]');
  await hit('[data-load="1"]');
  assert.equal(await page.locator('[data-load="1"]').textContent(),'确认载入','wave-zero progress also needs confirmation');
  await hit('[data-load="1"]');await ledger(ctx);
  assert.equal(await page.locator('#rainDial').textContent(),'03:05','reloaded through the real save drawer');
  await prop('cat');await prop('clock');await prop('window');
  assert.ok(await page.locator('.ledger-moon').isVisible());
  await page.keyboard.press('Escape');
  assert.ok(await page.evaluate(()=>!paused&&!WatchUI.isOpen()));
  await finish();
}

async function running(browser){
  const ctx=await setup(browser,1440,900,false),{page,prop,hit,snap,finish}=ctx;
  await page.evaluate(()=>{
    G.gold=G.power=50000;G.wave=6;StoryFlow.setPlayback(false);
    ['turret','frost','laser','tesla','flame','repair','poison','shield','amp','sonic'].forEach((k,i)=>tryBuild(k,Math.floor(i/5),i%5));
    startWave();G.waveTransition=null;
    for(let i=0;i<12;i++)spawnEnemy('brute',G.wave,i%3).x=30+i*19;
    Accessibility.set('uiEffects','full');
  });
  await ledger(ctx);await prop('window');await prop('door');
  assert.deepEqual(await readMarks(page),['clock','window','lamp'],'live attack changes the trace');
  await prop('clock');
  const sample=await page.evaluate(()=>[G.waveTime,document.getElementById('rainLens').toDataURL()]);
  await page.waitForFunction(([t,img])=>G.waveTime>t+.15&&!paused&&document.getElementById('rainLens').toDataURL()!==img,sample);
  await snap('ledger-battle');
  const rates=await page.evaluate(()=>{
    const view=document.getElementById('rainLens').getContext('2d'),copy=view.drawImage;
    const profile=Graphics.level,raf=window.requestAnimationFrame;
    let count=0;
    view.drawImage=function(...args){count++;return copy.apply(this,args)};
    window.requestAnimationFrame=()=>{throw Error('The room must not schedule its own loop')};
    function simulate(level){
      Graphics.level=level;WatchUI.update(1);count=0;
      for(let i=0;i<120;i++)WatchUI.update(1/120);
      return count;
    }
    try{return {high:simulate('high'),low:simulate('low')}}
    finally{view.drawImage=copy;Graphics.level=profile;window.requestAnimationFrame=raf}
  });
  assert.ok(rates.high>0&&rates.high<=10&&rates.low>0&&rates.low<=5,JSON.stringify(rates));
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('.rain-drops').evaluate(e=>getComputedStyle(e).animationName),'none');
  await prop('window');await prop('lamp');await prop('cat');await hit('#rainReturn');
  assert.equal(await page.evaluate(()=>NightLedger.view().ending),'coat');
  await finish();return rates;
}

async function combat(browser,phone) {
  const ctx=await setup(browser,phone?390:1440,phone?844:900,phone,'combat');
  const {page,journal,hit,finish}=ctx;
  await page.evaluate(()=>{G.wave=2;G.prepTimer=99;WatchUI.update(1)});
  await journal();await hit('#watchTabRoom');
  assert.equal(await page.locator('#watchEnterLedger').isVisible(),false);
  await page.evaluate(()=>document.getElementById('watchEnterLedger').click());
  await hit('#watchTabFinds');assert.equal(await page.locator('#watchLedgerAlbum').isVisible(),false);
  await hit('#watchClose');
  assert.equal(await page.locator('#rainRoom').count(),0);
  assert.ok(await page.evaluate(()=>NightLedger.view()===null&&!WatchUI.isOpen()&&!paused));
  await finish();
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const settings of [[1440,900,false,true],[390,844,true,true],[568,320,true,true,true],[320,568,true,false,true],[844,390,true],[768,1024,true]]){
      await reading(browser,...settings);
      console.log('Ledger: '+settings.slice(0,2).join('×')+' passed');
    }
    await shelf(browser);console.log('Ledger: real slot write / read passed');
    const rates=await running(browser);console.log('Ledger: active combat, reduced motion and previews/s: '+JSON.stringify(rates));
    await combat(browser,false);await combat(browser,true);console.log('Ledger: pure-combat desktop + touch passed');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
