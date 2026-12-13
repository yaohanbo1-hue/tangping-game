// Build first. Real local clicks, storage and reloads in throwaway contexts.
// Only the instant win/loss transitions are fixtures, not a timed playthrough.
require('./browser-env');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
async function run(browser,phone){
  const errors=[];
  const p=await browser.newPage({offline:true,viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8000);
  const tap=sel=>phone?p.locator(sel).tap():p.locator(sel).click();
  const start=phone?'#phoneMenuStart':'#btnStart',resume=phone?'#phoneMenuContinue':'#btnContinue';
  const wait=sel=>p.locator(sel).waitFor({state:'visible'});
  const panel=async(id,btn)=>{
    if(phone){await tap('#phoneMore');await tap('[data-panel="'+id+'"]');}
    else await tap(btn);
    await wait('#'+id+'.open');
  };
  const saves=()=>panel('savePanel','#btnSave');
  const slot=()=>p.evaluate(()=>SaveSystem._slotRaw(1));
  const locked=()=>p.evaluate(()=>!!_svPending);
  const verifyTrial=async()=>{
    await p.waitForFunction(()=>!G.over&&!paused&&$('overlay').style.display==='none');
    assert.deepEqual(await p.evaluate(()=>[G.experience,G.diffKey,G.mode,G.trialId,G.wave]),
      ['combat','hell','limited','sealed_arts',0]);
    assert.ok(await p.evaluate(()=>Math.abs(G.prepTotal-34*.7*1.15)<1e-8));
    assert.match(await p.locator('#btnStoryPlayback').getAttribute('title'),/纯战斗/);
    await p.keyboard.press('w');
    assert.equal(await p.evaluate(()=>G.skills.freeze||0),0);
    if(phone){
      await tap('#phoneSkills');
      assert.equal(await p.locator('#phoneSheet [data-skill]:disabled').count(),6);
      await tap('#phoneSheetClose');
    }
  };
  try{
    await p.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await tap('[data-experience="combat"]');await tap(start);await tap('#tutorialSkip');
    await tap(phone?'#phonePause':'#btnPause');
    await p.keyboard.press('s');
    await p.waitForFunction(()=>!!SaveSystem._slotRaw(0));
    await p.reload();await wait(resume);
    await tap('#btnSaveMgr');await tap('[data-del="0"]');await tap('[data-del="0"]');
    await p.keyboard.press('Escape');await wait(start);
    assert.equal(await p.locator('#savePanel').isVisible(),false);
    assert.equal(await p.locator(resume).isVisible(),false);
    assert.match(await p.locator('#saveInfo').textContent(),/尚无/);
    assert.equal(await p.evaluate(()=>SaveSystem._slotRaw(0)),null);
    // First-wave preparations count as progress, even while paused.
    await tap('[data-experience="combat"]');await tap(start);await tap('#tutorialSkip');
    await tap(phone?'#phonePause':'#btnPause');
    await saves();await tap('[data-save="1"]');
    const raw=await slot(),before=await p.evaluate(()=>G.runStamp);
    await tap('[data-load="1"]');
    assert.equal(await p.locator('[data-load="1"]').textContent(),'确认载入');
    assert.equal(await p.evaluate(()=>G.runStamp),before);
    assert.equal(await p.evaluate(()=>paused),true);
    await tap('[data-load="1"]');await p.waitForFunction(()=>!paused&&!_svPending);
    assert.notEqual(await p.evaluate(()=>G.runStamp),before);
    await saves();await tap('[data-del="1"]');assert.equal(await locked(),true);
    await p.evaluate(()=>gameOver());await wait('#toMenu');
    assert.equal(await locked(),false);
    assert.equal(await slot(),raw);
    assert.equal(await p.locator('#savePanel').isVisible(),false);
    await tap('#toMenu');await wait(start);
    // Reproduce a win with a panel covering the combat HUD; also unlock trials.
    await tap(start);await tap('#tutorialSkip');await panel('techPanel','#btnTech');
    await p.evaluate(()=>{G.wave=60;gameWin();});await wait('#toMenu2');
    assert.equal(await p.locator('#techPanel.open').count(),0);
    await tap('#toMenu2');await wait(start);
    await tap('[data-d="hell"]');await tap('[data-experience="combat"]');
    await tap('#btnTrials');await tap('[data-trial="sealed_arts"]');await tap('#trialStart');await tap('#tutorialSkip');
    await verifyTrial();
    await saves();await tap('[data-save="2"]');await tap('#saveClose');
    await p.keyboard.press('s');await p.waitForFunction(()=>!!SaveSystem._slotRaw(0));
    // A page reload resets menu choices to normal/story; both save paths must
    // nevertheless retry the original trial and restore the combat controls.
    for(const manual of [false,true]){
      await p.reload();
      if(manual){await tap('#btnSaveMgr');await tap('[data-load="2"]');}
      else await tap(resume);
      await verifyTrial();
      await panel('techPanel','#btnTech');
      await p.evaluate(()=>gameOver());await wait('#retryTrial');
      assert.equal(await p.locator('#techPanel.open').count(),0);
      await tap('#retryTrial');await verifyTrial();
    }
    await p.keyboard.press('s');await p.waitForFunction(()=>!!SaveSystem._slotRaw(0));
    await p.reload();await wait(resume);await tap('#btnSaveMgr');
    await tap('#svWipe');await tap('#svWipe');await tap('#saveClose');await wait(start);
    assert.equal(await p.locator(resume).isVisible(),false);
    assert.match(await p.locator('#saveInfo').textContent(),/尚无/);
    assert.equal(await p.evaluate(()=>[0,1,2,3].every(s=>SaveSystem._slotRaw(s)===null)),true);
    assert.deepEqual(errors,[]);
    console.log(phone?'touch':'desktop','delete/wipe, Esc, prep confirmation, panel handoff, trial auto/manual retry and sealed skills passed');
  }finally{await p.close();}
}
(async()=>{const browser=await chromium.launch();try{await run(browser,false);await run(browser,true);}finally{await browser.close();}})()
  .catch(e=>{console.error(e);process.exitCode=1;});
