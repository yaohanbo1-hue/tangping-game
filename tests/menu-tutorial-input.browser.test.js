require('./browser-env');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const entry=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'..','index.html'))).href;
(async()=>{
 const browser=await chromium.launch();
 try {
  for(const [width,height,phone] of [[1440,900,false],[1280,720,false],[390,844,true]]) {
   const ctx=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone});
   const page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const hit=sel=>phone?page.locator(sel).tap():page.locator(sel).click();
   await page.goto(entry);
   await page.keyboard.press('Tab');
   const focus=await page.evaluate(()=>({id:document.activeElement.id,background:!!document.activeElement.closest('#hud,#bottom,#detail,#adminBar,.slide,#runePanel,#questPanel,#phoneDock,#phoneGuide,#phoneSheet')}));
   assert.equal(focus.background,false,JSON.stringify(focus));
   if(!phone) await page.keyboard.press('Enter');
   assert.equal(await page.evaluate(()=>G.wave),0);
   assert.notEqual(await page.locator('#storyDialog').evaluate(el=>el.style.display),'flex');
   await hit('[data-experience="story"]'); await hit(phone?'#phoneMenuStart':'#btnStart');
   await page.locator('#tutorialNext').waitFor();
   assert.ok(await page.evaluate(()=>paused));
   assert.equal(await page.locator('#tutorialTitle').textContent(),'需要新手引导吗？');
   assert.equal(await page.locator('#tutorialNext').textContent(),'开始引导');
   assert.equal(await page.locator('#tutorialSkip').textContent(),'跳过引导');
   assert.ok(await page.evaluate(()=>$('overlay').inert && document.activeElement.id==='tutorialNext'));
   await page.keyboard.press('Enter');
   assert.equal(await page.locator('#tutorialCount').textContent(),'01 / 05');
   await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'tutorialCancel','Tab wraps to the first visible action');
   await page.keyboard.press('Shift+Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'tutorialNext','Shift+Tab wraps past the hidden previous button');
   await page.keyboard.press('Enter');
   assert.equal(await page.locator('#tutorialCount').textContent(),'02 / 05');
   await page.keyboard.press('Space');
   assert.equal(await page.locator('#tutorialCount').textContent(),'03 / 05');
   await page.keyboard.press('Enter');await page.keyboard.press('Space');await page.keyboard.press('Enter');
   await page.locator('#tutorialOverlay').waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>paused),false,'the last action commits the fresh run');
   assert.ok(await page.evaluate(()=>!$('overlay').inert && G.wave===0 && G.state==='build'),'no wave starts on a tutorial action');
   if(phone){
     await hit('#phonePause');await hit('#phoneMore');await hit('[data-panel="helpPanel"]');
   } else {
     await hit('#btnPause');await hit('#btnHelp');
   }
   assert.ok(await page.evaluate(()=>paused));
   await hit('#btnReplayTutorial');await hit('#tutorialSkip');
   assert.equal(await page.evaluate(()=>paused),true,'review must restore a manually paused run');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'btnReplayTutorial');
   await hit('#btnReplayTutorial');
   for(let i=0;i<5;i++) await hit('#tutorialNext');
   assert.equal(await page.evaluate(()=>paused),true,'all five pages preserve manual pause too');
   await hit('#btnReplayTutorial'); await page.keyboard.press('Escape');
   assert.equal(await page.evaluate(()=>paused),true);
   await hit('#helpClose');
   await hit(phone?'#phonePause':'#btnPause');
   assert.equal(await page.evaluate(()=>paused),false);
   assert.deepEqual(errors,[]);
   console.log(width+'×'+height+' menu isolation, tutorial native input and pause ownership passed');
   await ctx.close();
  }
 } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
