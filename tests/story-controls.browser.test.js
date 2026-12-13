// Exercise the real scroll surface and keyboard order with and without video.
// A new, disposable context per view; old save scenarios are synthetic.
require('./browser-env');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const out=path.join(__dirname,'..','artifacts','story-controls');
fs.mkdirSync(out,{recursive:true});
const reports=[];
async function exercise(browser,[name,width,height,phone,large]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(5000);
  const press=selector=>phone?page.locator(selector).tap():page.locator(selector).click();
  const focus=()=>page.evaluate(()=>document.activeElement.id||'answer-'+document.activeElement.dataset.idx);
  const capture=()=>page.evaluate(()=>{
    const p=$('storyDialog'),r=p.getBoundingClientRect(),body=$('storyReading');
    const film=$('storyMedia').getBoundingClientRect(), t=$('storyText').getBoundingClientRect(), clip=body.getBoundingClientRect();
    const controls=[...p.querySelectorAll('button')].filter(b=>!b.hidden&&b.getClientRects().length);
    return {filmWidth:film.width,filmHeight:film.height,textSeen:clip.bottom-t.top, xOverflow:p.scrollWidth-p.clientWidth,yOverflow:p.scrollHeight-p.clientHeight,
      readingOverflow:body.scrollHeight-body.clientHeight,readingTop:body.scrollTop,marker:$('storyScrollCue').hidden?'':$('storyScrollCue').textContent,
      childOverflow:$('storyText').scrollHeight-$('storyText').clientHeight,phone:document.body.classList.contains('phone-ui'),
      controls:controls.map(el=>{
        const c=el.getBoundingClientRect();return {name:el.id||'answer-'+el.dataset.idx,width:c.width,height:c.height,
          onPanel:c.top>=r.top-1&&c.bottom<=r.bottom+1&&c.left>=r.left-1&&c.right<=r.right+1,
          reachable:document.elementFromPoint(c.left+c.width/2,c.top+c.height/2)===el};
      })};
  });
  const rows=[];
  try{
    await page.addInitScript(()=>localStorage.setItem('tangping_tutorial_v1','1'));
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await press('[data-experience="story"]');await press(phone?'#phoneMenuStart':'#btnStart');await press('#tutorialSkip');
    await page.evaluate(large=>{paused=true;SFX.on=false;Music.setEnabled(false);Accessibility.set('textSize',large?'large':'normal');},large);
    for(const unavailable of [false,true]){
      await page.evaluate(missing=>{
        const s=WAVE_STORY.find(s=>s.wave===52),previous=WAVE_STORY[WAVE_STORY.indexOf(s)-1];
        const slot=STORY_VIDEO_SLOTS[s.sceneId];if(missing)slot.video=slot.video.replace(/\/([^/]+)$/,'/absent-$1');
        G.storyState=StoryFlow.blank();G.wave=previous.wave;StoryFlow.settle(previous,previous.choices[0],'manual');
        G.wave=s.wave;showStoryDialog(s);
      },unavailable);
      if(unavailable)await page.locator('#storyMedia .story-media-fallback').waitFor({state:'visible'});
      else await page.waitForFunction(()=>$('storyMedia').querySelector('video')?.readyState>=2);
      assert.equal(await focus(),'storyText',name+' accessible initial focus');
      await page.keyboard.press('Enter');await page.locator('#storyChoices .story-choice').last().waitFor();
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      const row=await capture();rows.push({unavailable,...row});
      assert.ok(row.xOverflow<2&&row.yOverflow<2&&row.childOverflow<2,JSON.stringify(row));
      assert.equal(row.controls.length,4);
      if(unavailable)assert.ok(row.filmHeight<=40,'unavailable video collapses to one line');
      else assert.ok(row.filmWidth>=100&&row.filmHeight>=55,'real film has nonzero size');
      if(name==='compact')assert.ok(row.textSeen>=32,'the first line is visible before scrolling: '+JSON.stringify(row));
      for(const c of row.controls)assert.ok(c.onPanel&&c.reachable&&(!phone||Math.min(c.height,c.width)>=43.9),JSON.stringify(row));
      if(name==='compact')assert.ok(row.readingOverflow>1,'large text must genuinely exercise the reading viewport');
      if(row.readingOverflow>1){
        assert.match(row.marker,/还有下文/);
        if(phone){
          const s=await page.context().newCDPSession(page),b=await page.locator('#storyReading').boundingBox();
          const x=b.x+b.width*.46,y=b.y+b.height*.90;
          const touch=(type,k)=>s.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:y-k*b.height*.11}]});
          await touch('touchStart',0);
          for(let k=1;k<=7;k++)await touch('touchMove',k);
          await touch('touchEnd',7);
          await page.waitForFunction(()=>$('storyReading').scrollTop>0);
          await s.detach();await page.locator('#storyText').focus();
        }
        await page.keyboard.press('End');
        await page.waitForFunction(()=>$('storyScrollCue').textContent.includes('末尾'));
        const tail=await capture();assert.ok(Math.abs(tail.readingTop-tail.readingOverflow)<2,'last line reachable');
        await page.keyboard.press('Home');await page.waitForFunction(()=>$('storyReading').scrollTop===0);
      }else assert.equal(row.marker,'');
      await page.screenshot({path:path.join(out,name+'-'+(unavailable?'fallback':'film')+'.png')});
      for(const expected of ['storyInspectOpen','answer-0','answer-1','storySkip','storyText']){
        await page.keyboard.press('Tab');assert.equal(await focus(),expected,name+' tab cycle');
      }
      await page.keyboard.press('Shift+Tab');assert.equal(await focus(),'storySkip');
      await page.keyboard.press('Enter');
      assert.ok(await page.evaluate(()=>!currentStory&&paused&&StoryFlow.playback&&!StoryFlow.answerAt(52)&&!META.storySeen.includes(52)));
    }
    // One skip during typing, then a genuine manual choice. Normal pause is
    // restored only after the second scene, not hidden behind a stale callback.
    await page.evaluate(()=>{
      paused=false;G.storyState=StoryFlow.blank();G.wave=5;
      showStoryDialog(WAVE_STORY.find(s=>s.wave===5));showStoryDialog(WAVE_STORY.find(s=>s.wave===6));
    });
    await press('#storySkip');
    assert.ok(await page.evaluate(()=>paused&&currentStory?.wave===6&&StoryFlow.playback&&!StoryFlow.answerAt(5)));
    await press('#storyText');await press('#storyChoices button[data-idx="0"]');await press('#storyNext');
    assert.ok(await page.evaluate(()=>!paused&&!currentStory&&!!StoryFlow.answerAt(6)));
    const badges=await page.evaluate(()=>{
      const read=()=>{
        paused=true;$('achPanel').classList.add('open');hudT=0;updateHUD(1);
        return [$('achCount').textContent,$('achCount2').textContent,$('achList').querySelectorAll('.ach').length,
          !!$('achList').querySelector('[data-k="npc3"]'),G.souls];
      };
      newGame();const data=SaveSystem.capture(),states=[read()];
      data.dream.npcs=[0,1,2].map(k=>({id:'npc_1',roomId:'lane_'+k}));newGame(data);states.push(read());
      checkAchievements();checkAchievements();states.push(read());
      const earned=SaveSystem.capture();earned.dream.npcs=[];newGame(earned);checkAchievements();states.push(read());
      newGame();states.push(read());return {total:ACHIEVEMENTS.length,states};
    });
    const n=badges.total,blank=['0/'+(n-1),'0/'+(n-1),n-1,false,0],earned=['1/'+n,'1/'+n,n,true,85];
    assert.deepEqual(badges.states,[blank,['0/'+n,'0/'+n,n,true,0],earned,earned,blank]);
    assert.deepEqual(errors,[]);reports.push({name,width,height,large,phone,rows,badges,errors});
    console.log(name+' real/fallback, scroll, focus, one-scene skip, legacy feat 21/22 display passed');
  }catch(e){console.error(name,JSON.stringify(rows));await page.screenshot({path:path.join(out,name+'-failure.png')});throw e;}
  finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const v of [['desktop',1440,900,false,false],['large',1280,720,false,true],['portrait',390,844,true,false],['compact',320,568,true,true],['landscape',568,320,true,true]])await exercise(browser,v);
  fs.writeFileSync(path.join(out,'controls.json'),JSON.stringify({engine:browser.version(),physicalDevice:false,reports},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
