// Synthetic wave setup and shortened final queue. The actual page owns the
// 800/900/2000 ms timers, cutscenes, controls, victory and JSON persistence.
require('./browser-env');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const out=path.join(__dirname,'..','artifacts','story-boundaries');
fs.mkdirSync(out,{recursive:true});
const reports=[];
async function run(browser,phone,scenario) {
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});
  const label=(phone?'portrait':'desktop')+'-'+scenario;
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(6500);
  const press=sel=>phone?page.locator(sel).tap():page.locator(sel).click();
  const beginWave=async()=>{
    await page.evaluate(()=>{paused=true;hudT=0;updateHUD(1);TouchControls.update();});
    if(phone)await press('#phoneMore');
    await press(phone?'[data-native="skip"]':'#btnSkip2');
  };
  const main=async(wave)=>page.waitForFunction(w=>currentStory===WAVE_STORY.find(s=>s.wave===w),wave);
  const finish=()=>page.evaluate(()=>{
    const before={status:G.storyState.events['wave:60']?.status||'not-open',
      buttons:$('storyChoices').querySelectorAll('button').length,at:performance.now()-window.testStart};
    G.spawnQueue=[];G.bossQueue=[];
    const boss=spawnEnemy('final',60,1);killEnemy(boss);G.enemies=[];
    return before;
  });
  const input=async()=>{await press('#storyText');await press('#storyChoices button[data-idx="1"]');await press('#storyNext');};
  const inspect=()=>page.evaluate(()=>({wave:G.wave,state:G.state,won:G.over&&G.state==='win',
    runs:META.runs,history:META.runHistory.length,ending:META.endingIds,over:G.over,cleared:G.cleared||0,
    playback:StoryFlow.playback,current:!!currentStory,remaining:storyQueue.length,panel:$('storyDialog').style.display,
    credit:G.lastReward,gold:META.gold,loopErrors:G.loopErrors||0}));
  try{
    await page.addInitScript(()=>{localStorage.setItem('tangping_tutorial_v1','1');});
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await press('[data-experience="story"]');
    if(scenario==='endless')await press('#modeCards [data-m="unlimited"]');
    await press(phone?'#phoneMenuStart':'#btnStart');await press('#tutorialSkip');
    await page.waitForFunction(()=>G?.experience==='story'&&!G.over&&$('overlay').style.display!=='flex');
    await page.evaluate(()=>{
      paused=true;SFX.on=false;Music.setEnabled(false);StoryFlow.setPlayback(true);G.wave=55;
      QuestSystem._s.idx=QUEST_CHAPTERS.length-1;QuestSystem._s.finished=true;
      for(const q of QUEST_CHAPTERS){const c=QuestSystem._ch(q.id);c.done=true;c.items=q.need;}
      showStoryDialog(WAVE_STORY.find(s=>s.wave===55));
    });
    await press('#storyText');await press('#storyChoices button[data-idx="0"]');await press('#storyNext');
    await page.evaluate(()=>{
      G.wave=59;G.state='build';G.prepTimer=20;G.prepTotal=20;saveGame(0);
      document.addEventListener('click',e=>{
        if(e.target.closest('#btnSkip2,[data-native="skip"]'))window.testStart=performance.now();
      },true);
    });
    await beginWave();
    assert.equal(await page.evaluate(()=>G.wave),60);
    if(scenario==='visible'||scenario==='late-intro'){
      await main(60);await press('#storyText');
      if(scenario==='late-intro')await page.waitForFunction(()=>storyQueue.some(row=>row.bossIntro));
    }else if(scenario==='answered'){await main(60);await input();}
    const killed=await finish();
    if(scenario==='visible'||scenario==='late-intro'){
      assert.equal(killed.status,'pending');assert.equal(killed.buttons,2);
    }else assert.equal(killed.status,scenario==='answered'?'settled':'not-open',label+' timing fixture');
    if(scenario!=='answered'){
      await main(60);await page.waitForFunction(()=>G.finalTransition?.ready);
      assert.ok(await page.evaluate(()=>!G.over&&!META.runs&&paused&&$('storyDialog').dataset.inputLocked==='true'));
      if(scenario==='skip'){
        await press('#storySkip');
      }else if(scenario==='off'){
        await press('#btnStoryPlayback');
      }else if(scenario==='exit'){
        await page.evaluate(()=>{G.admin=true;G.diffKey='admin';$('adminBar').style.display='flex';});
        await press('#adExit');
        await page.waitForFunction(()=>$('overlay').style.display==='flex'&&!currentStory);
        const exits=await page.evaluate(()=>META.runs);
        await press(phone?'#phoneMenuStart':'#btnStart');await press('#tutorialSkip');
        await page.waitForFunction(()=>!G.over&&G.wave===0&&$('overlay').style.display!=='flex');
        await page.waitForTimeout(2200);
        const after=await inspect();
        assert.equal(after.runs,exits);assert.equal(after.history,0);
        assert.equal(after.wave,0);assert.equal(after.current,false);assert.equal(after.over,false);
      }else if(scenario==='reload'){
        assert.ok(await page.evaluate(()=>saveGame(0)));
        await page.reload();await press(phone?'#phoneMenuContinue':'#btnContinue');
        await page.waitForFunction(()=>G?.resumeWave&&G.wave===60&&G.state==='build');
        await beginWave();await main(60);
        assert.ok(await page.evaluate(()=>!G.finalTransition&&!META.runs&&G.storyState.events['wave:60'].status==='pending'));
        await input();await finish();
      }else await input();
    }
    if(scenario==='endless'){
      await page.waitForFunction(()=>G.cleared===1&&G.state==='build');
      assert.ok(await page.evaluate(()=>!META.runs&&loadSave(0).run.prepTimer===25));
      await beginWave();
      await page.waitForFunction(()=>G.wave===61&&G.state==='wave');
      assert.equal(await page.evaluate(()=>G.cleared),1);
    }else if(scenario!=='exit'){
      await page.waitForFunction(()=>G.over&&G.state==='win');
      const a=await inspect();
      assert.equal(a.runs,1);assert.equal(a.history,1);
      assert.equal(a.playback,scenario!=='off');
      assert.deepEqual(a.ending,['off','skip'].includes(scenario)?[]:['trust_gratitude']);
      assert.equal(a.current,false);assert.equal(a.remaining,0);assert.equal(a.panel,'none');
      const elapsed=await page.evaluate(()=>performance.now()-window.testStart);
      if(elapsed<2300)await page.waitForTimeout(2300-elapsed);
      await page.keyboard.press('Space');assert.deepEqual(await inspect(),a,label+' late boss cue or repeated reward');
      if(scenario==='early')await page.screenshot({path:path.join(out,label+'-result.png')});
    }
    const outcome=await inspect();
    assert.equal(outcome.loopErrors,0);assert.deepEqual(errors,[]);
    reports.push({label,killed,outcome,errors});console.log(label+' passed '+killed.status+' -> '+outcome.state);
  }catch(e){console.error(label,await inspect());await page.screenshot({path:path.join(out,label+'-failure.png')});throw e;}
  finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const scenario of ['early','visible','answered','skip','late-intro','reload','endless','off','exit']){
      const types=(scenario==='exit'||scenario==='off')?[false]:[false,true];
      await Promise.all(types.map(phone=>run(browser,phone,scenario)));
    }
    fs.writeFileSync(path.join(out,'browser-final.json'),JSON.stringify({engine:browser.version(),physicalDevice:false,syntheticKills:true,reports},null,2));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
