// Run after node build.js. The same published HTML is exercised at native and
// CSS-scaled sizes, before and after the optional archives become available.
require('./browser-env');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname,'..');
const out = path.join(root,'artifacts','night-window');
fs.mkdirSync(out,{recursive:true});

async function verify(browser,width,height,phone,large) {
  const label = width+'x'+height+(large?'-large':'');
  const page = await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,
    reducedMotion:large?'reduce':'no-preference',deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(9000);
  const shot = name=>page.screenshot({path:path.join(out,label+'-'+name+'.png')});
  const hit = selector=>page.locator(selector).evaluate(el=>{
    const {left,top,bottom,right,width,height}=el.getBoundingClientRect();
    const elAtPoint=document.elementFromPoint(left+width/2,top+height/2);
    return !!(width && height && el.contains(elAtPoint) &&
      top>=0 && left>=0 && bottom<=innerHeight+1 && right<=innerWidth+1);
  });
  try {
    await page.goto(pathToFileURL(path.join(root,large?'shoudengren.html':'index.html')).href);
    await page.waitForSelector('.night-plate');
    await page.evaluate(large=>{
      if(large){Accessibility.set('textSize','large');Accessibility.set('uiEffects','simple');}
      UiArt.decorate();
    },large);
    const plate=await page.locator('.night-plate').evaluate(el=>({
      inert:getComputedStyle(el).pointerEvents==='none' && el.getAttribute('aria-hidden')==='true',
      static:getComputedStyle(el).animationName==='none'
    }));
    assert.ok(plate.inert && plate.static,label+' illustration is decorative only');
    const start=phone?'#phoneMenuStart':'#btnStart';
    assert.ok(await hit(start),label+' start visible before scrolling');
    assert.ok(await hit('#btnMusicHome'),label+' music reachable');
    assert.ok(await page.locator('#startPanel').evaluate(el=>el.scrollWidth<=el.clientWidth+1),label+' menu width');
    await shot('menu');
    await page.evaluate(()=>{
      for(const id of ['btnContinue','btnEndings','btnTrials'])document.getElementById(id).style.display='';
    });
    const shelves=await page.locator('.home-action-grid').evaluate(el=>({
      items:[...el.children].filter(item=>item.clientWidth>0).length,overflow:el.scrollWidth-el.clientWidth
    }));
    assert.equal(shelves.items,7,label+' all archives present');
    assert.ok(shelves.overflow<=1,label+' seven archives fit');
    if(!phone){
      assert.ok(await hit('#btnStart')&&await hit('#btnContinue'),label+' quick start and resume both reachable');
      await shot('archives');
    }
    await page.evaluate(()=>{
      for(const id of ['btnContinue','btnEndings','btnTrials'])document.getElementById(id).style.display='none';
    });
    const combat=page.locator('[data-experience="combat"]');
    if(phone){await combat.tap();await page.locator(start).tap();}
    else{await combat.click();await page.locator(start).focus();await page.keyboard.press('Enter');}
    await page.waitForFunction(()=>typeof G!=='undefined'&&G?.experience==='combat');
    await page.evaluate(()=>{paused=true;G.tipTimer=0;G.waveTransition=null;Music.setEnabled(false);SFX.on=false;render(1/60);});
    if(phone){
      await page.locator('#phoneBuild').waitFor({state:'visible'});
      assert.ok(await hit('#phoneBuild'),label+' build tab reachable');
      if(height>width){
        assert.equal(await page.locator('[data-room-cell]').count(),40);
        assert.equal(await page.locator('[data-room-cell][data-occupied="bed"]').count(),2);
      }
      await shot('battle');
      await page.locator('#phoneBuild').tap();
      assert.equal(await page.locator('[data-build]').count(),16);
      assert.ok(await hit('[data-build="miner"]'),label+' first item reachable');
      await shot('build');
    } else {
      const layout=await page.evaluate(()=>{
        const cards=[...document.querySelectorAll('#buildBar .card')];
        const instructions=document.getElementById('hint');
        return {cards:cards.length,clipped:cards.filter(c=>{
          const name=c.querySelector('.nm');
          return name.scrollWidth>name.clientWidth+1 || c.scrollHeight>c.clientHeight+1;
        }).map(c=>c.innerText),hint:instructions.scrollHeight-instructions.clientHeight};
      });
      assert.equal(layout.cards,16);
      assert.deepEqual(layout.clipped,[],label+' no cropped labels');
      assert.ok(layout.hint<=1,label+' keyboard legend fits');
      await shot('battle');
    }
    assert.deepEqual(errors,[],label+' browser exceptions');
    return label;
  } finally {await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try {
    const passed=[];
    for(const view of [[1440,900,false,false],[1366,768,false,true],[390,844,true,false],
                       [320,568,true,true],[844,390,true,false]])passed.push(await verify(browser,...view));
    console.log('Rain window, home controls and combat HUD passed: '+passed.join(', '));
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
