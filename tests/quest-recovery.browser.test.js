// node build.js first. Real file:// controls/timers and ephemeral saves;
// seeded objective drops and shortened queues, not a full unaided campaign.
require('./browser-env');
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
async function run(browser,phone){
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
  const tap=selector=>phone?page.locator(selector).tap():page.locator(selector).click();
  const quest=async()=>{if(phone){await tap('#phoneMore');await tap('[data-panel="questPanel"]');}else await tap('#btnQuest');};
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(9000);
  const entry=phone?'shoudengren.html':'index.html';
  try{
    await page.addInitScript(()=>localStorage.setItem('tangping_tutorial_v1','1'));
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',entry)).href);
    await tap('[data-experience="story"]');await tap(phone?'#phoneMenuStart':'#btnStart');await tap('#tutorialSkip');
    await page.waitForFunction(()=>G?.experience==='story'&&!paused&&!G.over);
    await quest();
    assert.equal(await page.locator('#questList .locked').count(),6);
    assert.doesNotMatch(await page.locator('#questList').innerText(),/雾之泪|最后一只闹钟|任意首领|undefined/);
    await tap('#questClose');
    if(phone)await tap('#phoneMore');
    await page.evaluate(()=>{G.wave=7;startWave();});
    await page.waitForFunction(()=>currentStory?.wave===8);
    assert.ok(await page.evaluate(()=>paused&&!TouchControls.sheetOpen()&&$('actCard').style.display==='none'));
    await page.keyboard.press('Enter');await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(()=>document.activeElement.closest('#storyDialog')!==null),'tab must not return to a hidden phone sheet');
    await tap('#storySkip');
    await page.waitForFunction(()=>currentStory===QUEST_CHAPTERS[0].hook);
    await tap('#storySkip');
    assert.equal(await page.evaluate(()=>paused),false);
    for(const manual of [false,true]){
      await page.evaluate(manual=>{
        // Complete the objective right before the player opens the notebook.
        paused=manual;G.wave=manual?16:11;G.state='build';G.prepTimer=30;
        G.spawnQueue=[];G.enemies=[];G.bossQueue=[];
        QuestSystem._s.idx=manual?1:0;WatchUI.update(1);
        const handoff=e=>{
          if(!e.target.closest('#watchEntry,[data-native="watch"]'))return;
          document.removeEventListener('click',handoff,true);
          const {def}=QuestSystem.getActive();G.state='wave';
          for(let n=0;n<4*def.need;n++)QuestSystem.onEnemyKilled({type:def.enemy,def:{},x:15,y:50});
          updateWave(1/60); // actual wave-end autosave, before the dialogue timer
        };
        document.addEventListener('click',handoff,true);
      },manual);
      if(phone){await tap('#phoneMore');await tap('[data-native="watch"]');}else await tap('#watchEntry');
      await page.waitForFunction(()=>WatchUI.isOpen()&&paused);
      await page.waitForFunction(()=>$('actCard').style.display==='flex'&&!WatchUI.isOpen());
      await page.keyboard.press('p');
      assert.ok(await page.evaluate(()=>paused&&$('storyDialog').dataset.inputLocked==='true'),'card still owns the pause');
      await page.waitForFunction(i=>currentStory===QUEST_CHAPTERS[i].done,manual?1:0);
      assert.ok(await page.evaluate(()=>paused&&$('actCard').style.display==='none'));
      await tap('#storySkip');
      assert.equal(await page.evaluate(()=>paused),manual,'restore the state before the notebook, not the notebook pause');
    }
    // The autosave preceded the skip. A reload must show just that unread cue.
    assert.equal(await page.evaluate(()=>loadSave(0).run.storyState.events['quest:q2:done'].status),'pending');
    await page.reload();await tap(phone?'#phoneMenuContinue':'#btnContinue');
    await page.waitForFunction(()=>currentStory===QUEST_CHAPTERS[1].done);
    assert.ok(await page.evaluate(()=>paused&&!storyQueue.length&&G.wave===16));
    await tap('#storyText');await tap('#storyChoices button[data-idx="1"]');await tap('#storyNext');
    await quest();
    assert.equal(await page.locator('#questList .done').count(),2);
    assert.doesNotMatch(await page.locator('#questCurrent').innerText(),/进行中/);
    assert.match(await page.locator('#questCurrent').innerText(),/17/);
    await tap('#questClose');
    await page.evaluate(()=>{
      G.wave=54; QuestSystem._s.idx=4;
      for(const def of QUEST_CHAPTERS.slice(0,5))QuestSystem._ch(def.id).done=true;
      startWave();
    });
    await page.waitForFunction(()=>currentStory?.wave===55&&$('storyMedia').querySelector('video')?.currentTime>0.08);
    const frame=await page.evaluate(()=>{
      const v=$('storyMedia').querySelector('video'),r=v.getBoundingClientRect();
      return {t:v.currentTime,visible:$('actCard').style.display==='none'&&!!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#storyDialog'),
        paused,unread:!StoryFlow.answerAt(55)};
    });
    assert.ok(frame.visible&&frame.paused&&frame.unread,JSON.stringify(frame));
    await tap('#storyText');await tap('#storyChoices button[data-idx="0"]');
    await page.evaluate(()=>{
      // Both answers count, but disabling playback must not reserve an empty
      // end-film rectangle. The result still belongs to the same ending.
      StoryFlow.setPlayback(false);StoryFlow.setPlayback(true);
      const s=WAVE_STORY.at(-1);G.wave=60;StoryFlow.settle(s,s.choices[0],'manual');StoryFlow.setPlayback(false);gameWin();
    });
    assert.ok(await page.evaluate(()=>META.endingIds.includes('trust_heard')&&!$('endingStoryMedia')&&!currentStory));
    assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>G.loopErrors||0),0);
    console.log(entry+': locked rows, card/notebook/manual pause, actual autosave/reload, W55 frame '+frame.t.toFixed(3)+'s, no empty ending video.');
  }finally{await page.close();}
}
(async()=>{const b=await chromium.launch();try{await Promise.all([false,true].map(p=>run(b,p)));}finally{await b.close();}})()
  .catch(e=>{console.error(e);process.exitCode=1;});
