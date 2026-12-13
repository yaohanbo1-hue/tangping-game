// Run node build.js first. Native play/room/choice controls, transient storage.
require('./browser-env');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');

async function inspect(browser,phone) {
  const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    hasTouch:phone,isMobile:phone});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const tap=selector=>phone?page.locator(selector).tap():page.locator(selector).click();
  const open=async()=>{
    if(phone){await tap('#phoneMore');await tap('[data-native="watch"]');}
    else await tap('#watchEntry');
    await page.locator('#watchNotebook').waitFor({state:'visible'});
  };
  try{
    await page.addInitScript(()=>{
      localStorage.setItem('tangping_tutorial_v1','1');
      localStorage.setItem('tangping_story_playback','off');
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await tap('[data-experience="story"]');
    await tap(phone?'#phoneMenuStart':'#btnStart');await tap('#tutorialSkip');
    await page.waitForFunction(()=>G?.experience==='story'&&!paused);
    await page.evaluate(()=>{
      StoryFlow.setPlayback(false);G.wave=13;startWave();WatchUI.update(1);
      window.quietStart=performance.now();
    });
    await open();
    await tap('[data-watch-tab="room"]');
    // Wait beyond the ordinary acceptance cue. A silent cue is now skipped
    // immediately; no late callback may close the room at 2.5 seconds.
    await page.waitForFunction(()=>performance.now()-window.quietStart>2550&&StoryFlow.state().events[StoryFlow.key(QUEST_CHAPTERS[0].hook)]?.method==='default');
    const after=await page.evaluate(()=>[WatchUI.isOpen(),paused,$('storyDialog').style.display,
      StoryFlow.state().events[StoryFlow.key(QUEST_CHAPTERS[0].hook)]?.status]);
    assert.deepEqual(after,[true,true,'none','settled'],'silent quest must not close the player’s room');
    assert.ok(await page.locator('[data-prop="window"]').isVisible());
    await page.evaluate(()=>{
      showStoryDialog(null);
      StoryFlow.setPlayback(true);
      showStoryDialog(QUEST_CHAPTERS[0].hook); // already settled
    });
    assert.ok(await page.evaluate(()=>WatchUI.isOpen() && paused && !currentStory));
    for(const manual of [false,true]){
      if(manual){await page.evaluate(()=>{paused=true;WatchUI.update(1);});await open();}
      assert.ok(await page.evaluate(()=>WatchUI.isOpen() && paused));
      await page.evaluate(manual=>showStoryDialog({
        storyId:'takeover-'+manual,speaker:'旁白',text:'雨停了。',choices:[{text:'继续'}],
      }),manual);
      assert.ok(await page.evaluate(()=>!WatchUI.isOpen()&&paused&&$('storyDialog').dataset.inputLocked==='true'));
      await tap('#storyText');await tap('#storyChoices .story-choice');await tap('#storyNext');
      assert.deepEqual(await page.evaluate(()=>[paused,!!currentStory,$('storyDialog').style.display]),
        [manual,false,'none'],'a story may only undo its own pause');
    }
    assert.deepEqual(errors,[]);
    console.log((phone?'Portrait':'Desktop')+': silent quest retained the room; genuine dialog restored play/manual pause correctly.');
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try {for(const phone of [false,true])await inspect(browser,phone);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
