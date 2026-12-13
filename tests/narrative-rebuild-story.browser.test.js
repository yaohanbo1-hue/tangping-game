// Offline chapter tour. Enter through the menu, then cue authored chapters
// without simulating the intervening battles. No optional clues or real saves.
'use strict';
require('./browser-env');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const root = path.join(__dirname,'..');
const missing = process.argv.includes('--missing-films');
const out = path.join(root,'artifacts','narrative-tour',missing?'missing':'films');
fs.mkdirSync(out,{ recursive:true });
const views = [
  ['small-large',320,568,true,1,1],
  ['desktop',1440,900,false,0,0],
  ['phone',390,844,true,0,1],
  ['desktop-large',1280,720,false,1,0],
];

async function tour(browser,[label,width,height,touch,route,reply]) {
  const ctx = await browser.newContext({
    viewport:{width,height}, isMobile:touch, hasTouch:touch,
    offline:true, deviceScaleFactor:1, reducedMotion:'reduce',
  });
  const page=await ctx.newPage(), errors=[], media=new Set(), rows=[];
  const hit = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
  page.setDefaultTimeout(9000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',req=>{
    const url=req.url();
    if (/^https?:/.test(url)) errors.push('Unexpected external request');
    if (/\.mp4(?:\?|$)/i.test(url)) media.add(url.split('/').slice(-2).join('/'));
  });
  async function verifyMedia(box) {
    if (missing) {
      await page.locator(box+' .story-media-fallback').waitFor({state:'visible'});
    } else {
      await page.waitForFunction(id=>{
        const v=document.querySelector(id+' video');
        return v && v.readyState>=2 && v.muted && v.videoWidth>0;
      },box);
    }
  }
  try {
    await page.goto(pathToFileURL(path.join(root,'index.html')).href);
    await hit('[data-experience="story"]');
    await hit(touch?'#phoneMenuStart':'#btnStart');await hit('#tutorialSkip');
    if (await page.locator('#tutorialSkip').isVisible()) await hit('#tutorialSkip');
    const scenes=await page.evaluate(({large,missing})=>{
      hideStoryDialog(); paused=true; G.experience='story'; G.mode='limited';
      G.prepTimer=9999; SFX.on=false; Music.setEnabled(false);
      StoryFlow.setPlayback(true); Accessibility.set('textSize',large?'large':'normal');
      // Change the local page context only: do not rename or delete any files.
      if (missing) for (const s of Object.values(STORY_VIDEO_SLOTS))
        s.video=s.video.replace(/\/([^/]+)$/,'/missing-$1');
      return WAVE_STORY.map(s=>({wave:s.wave,scene:s.sceneId,choices:s.choices,text:s.text}));
    },{large:label.includes('large'),missing});
    let prior='';
    for (const node of scenes) {
      const w=node.wave;
      const initialTop=await page.evaluate(w=>{
        G.wave=w;showStoryDialog(WAVE_STORY.find(s=>s.wave===w));
        // A tap on the text may itself scroll it into view. Check the visible
        // container before any input, not just the inner span's scrollTop.
        return document.getElementById('storyReading').scrollTop;
      },w);
      await hit('#storyText');
      if (node.scene) await verifyMedia('#storyMedia');
      const row=await page.evaluate(initialTop=>{
        const panel=document.getElementById('storyDialog'), text=document.getElementById('storyText');
        const reading=document.getElementById('storyReading');
        const rect=panel.getBoundingClientRect(), echo=document.getElementById('storyEcho');
        const buttons=[...panel.querySelectorAll('.story-choice')].map(b=>{
          const r=b.getBoundingClientRect();
          const center=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          return {height:r.height,visible:r.top>=rect.top-1 && r.bottom<=rect.bottom+1 && b.contains(center)};
        });
        return {wave:G.wave,body:text.textContent,echo:echo.textContent,
          widthOverflow:Math.max(panel.scrollWidth-panel.clientWidth,reading.scrollWidth-reading.clientWidth,text.scrollWidth-text.clientWidth),
          panelOverflow:panel.scrollHeight-panel.clientHeight,bodyHeight:reading.clientHeight,
          bodyScroll:reading.scrollHeight-reading.clientHeight,initialTop,buttons};
      },initialTop);
      rows.push(row);
      const key=label+' W'+w;
      assert.equal(row.body,node.text,key);
      assert.equal(row.echo,prior,key);
      assert.equal(row.initialTop,0,key+' must open at start of full text');
      assert.ok(row.widthOverflow<=1 && row.panelOverflow<=1,key+' controls overflow');
      assert.ok(row.bodyHeight>=48,key+' text area too small');
      assert.ok(row.buttons.every(b=>b.visible && (!touch || b.height>=47)),key+' unreachable reply');
      if ([5,19,52,55,58,60].includes(w))
        await page.screenshot({path:path.join(out,label+'-w'+w+'.png')});
      if (row.bodyScroll>1) {
        await page.locator('#storyScrollCue').waitFor({state:'visible'});
        await page.locator('#storyText').press('End');
        const hidden=await page.locator('#storyReading').evaluate(t=>{
          return t.scrollHeight-t.scrollTop-t.clientHeight;
        });
        assert.ok(hidden<=1,key+' end of long text cannot be reached');
      }
      prior='';
      if (node.choices) {
        const option=w===55?route:w===60?reply:(w+route)%2;
        await hit('.story-choice[data-idx="'+option+'"]');
        assert.equal(await page.locator('.story-result').innerText(),node.choices[option].effect);
        prior=node.choices[option].followup||'';
      }
      await hit('#storyNext');
      const settled=await page.evaluate(()=>({paused,open:!!currentStory,seen:META.storySeen.length}));
      assert.ok(settled.paused && !settled.open && settled.seen===rows.length,key+' did not close once');
    }
    const result=await page.evaluate(()=>{
      gameWin();
      const chosen=STORY_ENDINGS.find(e=>META.endingIds.includes(e.id));
      return {ending:META.endingIds,history:META.runHistory.length,state:G.state,
        props:Object.keys(StoryFlow.state().props),shown:!!chosen && document.getElementById('overlay').textContent.includes(chosen.text)};
    });
    assert.deepEqual(result.ending,[(route?'listen':'trust')+'_'+(reply?'gratitude':'heard')]);
    assert.equal(result.state,'win');
    assert.equal(result.history,1);
    assert.equal(result.props.length,0);
    assert.equal(result.shown,true);
    await verifyMedia('#endingStoryMedia');
    await page.screenshot({path:path.join(out,label+'-win.png')});
    assert.equal(rows.length,37);
    assert.equal(media.size,12);
    assert.ok([...media].every(u=>u.startsWith('story-original/'+(missing?'missing-':''))));
    assert.deepEqual(errors,[]);
    const summary={label,missing,chapters:rows.length,ending:result.ending[0],media:media.size,
      minTextHeight:Math.min(...rows.map(r=>r.bodyHeight)),maxPanelOverflow:Math.max(...rows.map(r=>r.panelOverflow))};
    console.log(JSON.stringify(summary));
    return summary;
  } finally {
    fs.writeFileSync(path.join(out,label+'.json'),JSON.stringify({rows,media:[...media],errors},null,2));
    await ctx.close();
  }
}

(async()=>{
  const browser=await chromium.launch();
  try {
    const results=await Promise.allSettled(views.map(v=>tour(browser,v)));
    for (const result of results) if (result.status==='rejected') throw result.reason;
    const summary={browser:browser.version(),physicalDevice:false,stagedChapters:true,views:results.map(r=>r.value)};
    fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
