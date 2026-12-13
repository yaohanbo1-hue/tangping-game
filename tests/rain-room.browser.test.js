// node build.js && node tests/rain-room.browser.test.js
// Drive the shipped entry point. Phone coverage is touch emulation, not hardware.
require('./browser-env');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'artifacts', 'rain-room');
const entry = pathToFileURL(path.join(root,'index.html')).href;
fs.mkdirSync(out,{recursive:true});

async function setup(browser, width, height, phone, mode='story', large=false) {
  const page = await browser.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const touchHUD=phone && Math.min(width,height)<=600;
  const hit = selector => phone ? page.locator(selector).tap() : page.locator(selector).click();
  const snap = name => page.screenshot({path:path.join(out,name+'-'+width+'.png')});
  const prop = key => hit('[data-rain-prop="'+key+'"]');
  const answer = i => hit('[data-rain-answer="'+i+'"]');
  const journal = async () => {
    if (touchHUD) { await hit('#phoneMore'); await hit('[data-native="watch"]'); }
    else await hit('#watchEntry');
    assert.ok(await page.evaluate(()=>WatchUI.isOpen() && !WatchUI.isLive() && paused),'notebook owns pause');
  };
  const enter = async () => {
    await journal();
    await hit('#watchTabRoom'); await hit('#watchEnterLive');
    assert.ok(await page.evaluate(()=>WatchUI.isLive() && WatchUI.isOpen()),'interactions belong to the room');
  };
  await page.goto(entry);
  await hit('[data-experience="'+mode+'"]');
  await hit(touchHUD?'#phoneMenuStart':'#btnStart');await hit('#tutorialSkip');
  if (mode==='story') await hit('#tutorialSkip');
  await page.evaluate(large=>{ SFX.on=false; Music.setEnabled(false); if (large) Accessibility.set('textSize','large'); },large);
  const finish = async () => {
    assert.equal(await page.evaluate(()=>G.loopErrors||0),0);
    assert.deepEqual(errors,[]);await page.close();
  };
  return {page,hit,snap,prop,answer,journal,enter,finish};
}

async function story(browser,width,height,phone,large=false) {
  const {page,hit,snap,prop,answer,journal,enter,finish}=await setup(browser,width,height,phone,'story',large);
  await enter();
  const timer=await page.evaluate(()=>G.prepTimer);
  await page.waitForFunction(t=>G.prepTimer < t-.1 && !paused, timer);
  const layout=await page.evaluate(()=>{
    const scene=document.getElementById('rainRoom'), frame=scene.querySelector('.rain-layout');
    const r=frame.getBoundingClientRect(),lens=document.getElementById('rainLens').getBoundingClientRect();
    const marks=[...scene.querySelectorAll('[data-rain-prop]')].map(b=>{
      const p=b.getBoundingClientRect();
      return [b.dataset.rainProp,p.width,p.height,b.contains(document.elementFromPoint(p.x+p.width/2,p.y+p.height/2))];
    });
    return {fits:r.top>=0&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&frame.scrollWidth<=frame.clientWidth+1,
      corner:lens.x>innerWidth*.44&&lens.y<innerHeight*.25,marks};
  });
  assert.ok(layout.fits&&layout.corner&&layout.marks.length===5&&layout.marks.every(([,w,h,hit])=>w>=44&&h>=44&&hit),JSON.stringify(layout));
  await hit('#rainPause');
  assert.equal(await page.evaluate(()=>paused),true,'manual pause works while looking out');
  const baseline = await page.evaluate(()=>{
    // A real affordable card is armed before the touches. A leaking board click
    // would spend gold, build something, clear the cursor or change the selection.
    G.gold=5000; selectBuild('turret');
    globalThis.inspectBoard=()=>JSON.stringify([G.gold,G.souls,G.power,G.buildings.length,G.skills,G.prepTimer,selectedBuildKey,!!selected,timeScale,paused]);
    return inspectBoard();
  });
  await page.keyboard.press('q');await page.keyboard.press('p');
  await hit('#rainHint');
  assert.equal(await page.locator('[data-hint=true][data-rain-prop=cat]').count(),1);
  await prop('cat');await prop('door');await answer(1);
  assert.equal(await page.evaluate(()=>RainPrints.view().step),2,'wrong answer remains on the same impression');
  await snap('question');
  await answer(0);await prop('lamp');await hit('#rainNext');
  await prop('window');await prop('clock');await answer(0);await prop('cat');
  await hit('#rainNext');await prop('lamp');await prop('window');await answer(0);await prop('door');
  assert.equal(await page.evaluate(()=>RainPrints.view().count),3);
  assert.ok(await page.locator('.rain-boat').isVisible(),'paper boat appears on the illustration');
  assert.equal(await page.evaluate(()=>inspectBoard()),baseline,'no board or shortcut leak');
  await snap('boat');
  await hit('#rainBook');await hit('#watchTabFinds');
  assert.equal(await page.locator('#watchPrintAlbum [data-done=true]').count(),3);
  assert.equal(await page.locator('#watchFinds article').count(),6,'old album retained');
  await hit('#watchClose');
  assert.equal(await page.evaluate(()=>paused),true,'pause survives room to notebook to battlefield');
  await enter();
  assert.equal(await page.evaluate(()=>paused),true,'entering during manual pause leaves it alone');
  await hit('#rainPause');await hit('#rainReturn');
  assert.ok(await page.evaluate(()=>!WatchUI.isOpen()&&!paused),'one tap returns to the active defense');
  if (!phone) {
    await journal();
    await hit('#watchQuickLive');
    await page.keyboard.press('Escape');
    assert.ok(await page.evaluate(()=>!WatchUI.isOpen()&&!paused&&document.activeElement.id==='watchEntry'),'escape restores focus');
    await page.locator('#btnRune').click();
    assert.ok(await page.locator('#runePanel').isVisible(),'HUD notebook no longer covers the rune button');
  }
  await finish();
}

async function battle(browser) {
  const {page,journal,hit,prop,snap,finish}=await setup(browser,1440,900,false);
  // A built-up seventh wave, before the first quest. Do not drive a second loop.
  await page.evaluate(()=>{
    StoryFlow.setPlayback(false);G.wave=6;G.gold=50000;G.power=50000;
    ['turret','frost','laser','tesla','flame','amp','poison','generator','shield','sonic','bank','miner'].forEach((type,i)=>{
      if (tryBuild(type,Math.floor(i/5),i%5)) G.buildings.at(-1).animY=0;
    });
    startWave();G.waveTransition=null;G.doors[1].hp=210;
    for (let i=0;i<12;i++) spawnEnemy(['brute','grunt','flier'][i%3],G.wave,i%3).x=50+Math.floor(i/3)*58;
  });
  await journal();await hit('#watchQuickLive');
  const first=await page.evaluate(()=>({t:G.waveTime,pixels:document.getElementById('rainLens').toDataURL()}));
  await page.waitForFunction(({t,pixels})=>G.waveTime>t+.2 && document.getElementById('rainLens').toDataURL()!==pixels,first);
  await prop('cat');await prop('door');
  assert.ok(await page.evaluate(()=>G.state==='wave'&&!paused&&WatchUI.isLive()));
  await snap('battle');
  const handoff=await page.evaluate(()=>{
    StoryFlow.setPlayback(true);
    showStoryDialog({speaker:'旁白',text:'门边又多了一笔。',choices:[{text:'继续',effect:''}]});
    return [WatchUI.isOpen(),paused,document.getElementById('storyDialog').dataset.inputLocked];
  });
  assert.deepEqual(handoff,[false,true,'true'],'story takes the pause and room releases it');
  await finish();
}

async function combat(browser,phone) {
  const {page,hit,journal,finish}=await setup(browser,phone?390:1440,phone?844:900,phone,'combat');
  await page.evaluate(()=>{G.wave=2;G.prepTimer=99;WatchUI.update(1)});
  assert.ok(await page.evaluate(()=>!WatchUI.isOpen()&&!paused),'no automatic story layer');
  await journal();
  assert.equal(await page.locator('#watchQuickLive').isVisible(),false);
  await hit('#watchTabRoom');
  assert.equal(await page.locator('#watchEnterLive').isVisible(),false);
  assert.equal(await page.locator('#watchProps button').count(),5,'existing props still available');
  await page.evaluate(()=>document.getElementById('watchEnterLive').click());
  assert.equal(await page.locator('#rainRoom').count(),0,'cannot open through a hidden control');
  await hit('#watchTabFinds');
  assert.equal(await page.locator('#watchPrintAlbum').isVisible(),false);
  await hit('#watchClose');
  assert.ok(await page.evaluate(()=>!WatchUI.isOpen()&&!paused&&RainPrints.view()===null));
  await finish();
}

async function main() {
  const browser=await chromium.launch();
  try {
    for(const opts of [[1440,900,false],[390,844,true],[320,568,true,true],[844,390,true],[568,320,true,true]]) {
      await story(browser,...opts);console.log('Rain room: story '+opts.slice(0,2).join('×')+' passed');
    }
    await battle(browser);console.log('Rain room: changing battle preview and modal hand-off passed');
    for(const phone of [false,true]) await combat(browser,phone);
    console.log('Rain room: pure-combat desktop and touch passed');
  } finally { await browser.close(); }
}
if (require.main===module) main().catch(error=>{console.error(error);process.exitCode=1});
module.exports={setup};
