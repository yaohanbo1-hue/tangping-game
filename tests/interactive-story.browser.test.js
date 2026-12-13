// Run node build.js first. Only disposable file:// Chromium profiles.
// The fixture steers the wave, not the dialogue: activate real controls,
// including touch and keyboard; use the game's own JSON save/restore.
require('./browser-env');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const out=path.resolve(__dirname,'../artifacts/story-interactions');fs.mkdirSync(out,{recursive:true});
const reports=[];
async function inspect(browser,name,width,height,phone,large) {
  const page=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(7500);
  const tap=target=>phone?page.locator(target).tap():page.locator(target).click();
  const ready=async()=>page.waitForFunction(()=>G?.experience==='story'&&$('overlay').style.display!=='flex');
  const shots=[];
  try{
    await page.addInitScript(()=>{localStorage.setItem('tangping_tutorial_v1','1');localStorage.setItem('tangping_story_playback','on');});
    await page.goto(pathToFileURL(path.join(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await tap('[data-experience="story"]');await tap(phone?'#phoneMenuStart':'#btnStart');await tap('#tutorialSkip');await ready();
    await page.evaluate(large=>{
      Accessibility.set('textSize',large?'large':'normal');paused=true;SFX.on=false;Music.setEnabled(false);
      globalThis.storyBoard=()=>JSON.stringify([G.gold,G.power,G.souls,G.waveSpentGold,G.waveSpentSouls,G.stats,G.fate,G.fateWave,
        G.melodyBuff,G.affection,G.skills,G.bed,G.doors,G.buildings,G.runeBag,G.event,G.buff,G.tech,G.ach,G.prize,G.quest,G.spawnQueue,
        G.bossQueue,NPCGuardians.getRecruited(),META.gold,META.inv,META.fragments,META.endingIds,DeepDream.getCurrentLevel()]);
    },large);
    for(const wave of [5,19,52]) {
      const before=await page.evaluate(w=>{
        G.wave=w; paused=true;
        showStoryDialog(WAVE_STORY.find(s=>s.wave===w));
        return {state:storyBoard(),notes:SFX.stats().played};
      },wave);
      if(phone)await tap('#storyText');
      else {assert.equal(await page.evaluate(()=>document.activeElement.id),'storyText');await page.keyboard.press('Enter');}
      await page.locator('#storyInspectOpen').waitFor({state:'visible'});
      assert.equal(await page.locator('#storyChoices .story-choice').count(),2,'a close-up is never required');
      if(phone)await tap('#storyInspectOpen');
      else {await page.locator('#storyInspectOpen').focus();await page.keyboard.press('Enter');}
      await page.locator('#storyInspect').waitFor({state:'visible'});
      assert.equal(await page.locator('#storyChoices').isVisible(),false);
      const entry=await page.evaluate(()=>{
        const p=$('storyDialog'), controls=[...$('storyInspect').querySelectorAll('button,input')].filter(n=>n.getClientRects().length);
        const r=p.getBoundingClientRect();
        return {overflow:p.scrollWidth-p.clientWidth,x:r.left,y:r.top,right:r.right,bottom:r.bottom,
          controls:controls.map(b=>({id:b.id,height:b.getBoundingClientRect().height,width:b.getBoundingClientRect().width}))};
      });
      assert.ok(entry.overflow<=1&&entry.x>=-1&&entry.y>=-1&&entry.right<=width+1&&entry.bottom<=height+1,JSON.stringify(entry));
      if(phone)assert.ok(entry.controls.every(c=>c.width>=43.9&&c.height>=43.9),JSON.stringify(entry));
      await page.keyboard.press('q');await page.keyboard.press('p');
      assert.equal(await page.evaluate(()=>paused),true,'no combat hotkeys');
      if(wave===5){
        if(phone)await tap('#storyPropAct');else await page.keyboard.press('Enter');
        await tap('#storyPropRight');
        assert.equal(await page.evaluate(()=>StoryProps.get(currentStory).position),2);
        // Save an unfinished manipulation, not only a successful one.
        await page.evaluate(()=>{
          G.state='wave';G.waveStartGold=G.gold;G.waveStartSouls=G.souls;G.waveSpentGold=G.waveSpentSouls=0;
          const captured=JSON.parse(JSON.stringify(SaveSystem.capture()));newGame(captured);G.state='build';G.resumeWave=false;paused=true;
          showStoryDialog(WAVE_STORY.find(s=>s.wave===5));
        });
        await tap('#storyText');await tap('#storyInspectOpen');
        assert.equal(await page.evaluate(()=>StoryProps.get(currentStory).position),2,'reload preserves exact angle');
        // The game save itself normalizes the battle; compare only inspection changes from here.
        before.state=await page.evaluate(()=>storyBoard());before.notes=await page.evaluate(()=>SFX.stats().played);
        await tap('#storyPropRight');
      }else if(wave===19){
        if(phone){
          const r=await page.locator('#storyPropDrawing').boundingBox();
          const a=14*Math.PI/30;
          await page.touchscreen.tap(r.x+r.width*(.5+.4*Math.sin(a)),r.y+r.height*(.5-.4*Math.cos(a)));
        }else{
          await page.locator('#storyPropDrawing').focus();
          for(let k=0;k<7;k++)await page.keyboard.press('ArrowRight');
        }
      }else{
        await tap('#storyPropAct');assert.ok(!(await page.evaluate(()=>StoryProps.get(currentStory).done)),'wrong-second preview is reversible');
        if(phone){
          const r=await page.locator('#storyPropTape').boundingBox();await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
        }else{
          await page.locator('#storyPropTape').focus();await page.keyboard.press('Home');
          for(let k=0;k<4;k++)await page.keyboard.press('ArrowRight');
        }
        assert.equal(await page.evaluate(()=>StoryProps.get(currentStory).position),419);
        assert.equal(await page.evaluate(()=>StoryProps.get(currentStory).done),false,'seeking alone is not auditioning');
        await tap('#storyPropAct');await tap('#storyPropAct');
        assert.doesNotMatch(await page.locator('#storyInspect').innerText(),/停止键|钥匙|赵磊|吃早饭/);
      }
      const result=await page.evaluate(()=>({done:StoryProps.get(currentStory).done,caption:$('storyPropCaption').textContent,
        state:storyBoard(),played:SFX.stats().played,focus:document.activeElement.id}));
      assert.equal(result.done,true,name+' W'+wave+': '+result.caption);
      assert.equal(result.state,before.state,'interaction never spends or awards');
      assert.equal(result.played,before.notes,'mute is exact; captions still work');
      await page.screenshot({path:path.join(out,name+'-W'+wave+'.png')});
      shots.push({wave,caption:result.caption,entry});
      if(phone)await tap('#storyInspectBack');else await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'storyInspectOpen');
      await tap('#storyChoices [data-idx="1"]');
      assert.ok(await page.locator('.story-result').isVisible());
      assert.equal(await page.evaluate(()=>storyBoard()),before.state,'choosing after a prop is equally neutral');
      await tap('#storyNext');
      const next=await page.evaluate(w=>{
        const i=WAVE_STORY.findIndex(s=>s.wave===w),current=WAVE_STORY[i],next=WAVE_STORY[i+1];
        const state=JSON.parse(JSON.stringify(G.storyState));StoryFlow.restore(state,w);G.wave=next.wave;showStoryDialog(next);
        return {e:$('storyEcho').textContent,f:current.choices[1].followup,n:StoryProps.defs[w].after};
      },wave);
      assert.ok(next.e.includes(next.n),'observation echoes into the next main scene');
      if(next.f)assert.ok(next.e.includes(next.f),'same reply resumes, not the other branch');
      await page.evaluate(()=>{hideStoryDialog();});
    }
    // Explicitly bypass all three. No scene should force a puzzle or read mark.
    for(const wave of [5,19,52]) {
      await page.evaluate(w=>{G.storyState=StoryFlow.blank();G.wave=w;paused=true;showStoryDialog(WAVE_STORY.find(s=>s.wave===w));},wave);
      await tap('#storyText');await tap('#storyChoices [data-idx="0"]');await tap('#storyNext');
      assert.ok(await page.evaluate(w=>!currentStory&&!G.storyState.props[w]&&StoryFlow.answerAt(w)?.text,wave));
    }
    // Native UI transitions and an old detached control cannot activate another run.
    const stale=await page.evaluate(()=>{
      G.storyState=StoryFlow.blank();G.wave=5;paused=false;const scene=WAVE_STORY.find(s=>s.wave===5);
      showStoryDialog(scene);$('storyText').click();$('storyInspectOpen').click();
      const old=$('storyPropAct');StoryFlow.setPlayback(false);const stopped=!currentStory&&!paused&&$('storyInspect').hidden;
      newGame();G.wave=5;StoryFlow.setPlayback(true);showStoryDialog(scene);$('storyText').click();$('storyInspectOpen').click();
      old.click();const position=StoryProps.get(scene).position;StoryFlow.setPlayback(false);
      return {stopped,position,hidden:$('storyInspect').hidden,open:!!currentStory};
    });
    assert.deepEqual(stale,{stopped:true,position:0,hidden:true,open:false});
    assert.deepEqual(errors,[]);
    reports.push({name,width,height,phone,large,physicalDevice:false,shots,errors});
    console.log(name+': 3 close-ups, optional bypass, save/echo, sound, keyboard/touch and stale controls passed.');
  }catch(e){await page.screenshot({path:path.join(out,name+'-failure.png')});throw e;}
  finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch();
 try {
   for(const v of [['desktop',1440,900,false,false],['portrait',390,844,true,false],['compact',320,568,true,true],['landscape',568,320,true,true]])await inspect(browser,...v);
   fs.writeFileSync(path.join(out,'validation.json'),JSON.stringify({engine:browser.version(),reports},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
