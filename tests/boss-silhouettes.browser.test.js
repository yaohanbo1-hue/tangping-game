// node build.js && node tests/boss-silhouettes.browser.test.js
// Controlled encounter fixtures; an alpha mask is not a player recognition score.
require('./browser-env');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const out=path.resolve(__dirname,'../artifacts/boss-silhouettes');
fs.mkdirSync(out,{recursive:true});
const save=(stem,url)=>fs.writeFileSync(path.join(out,stem+'.png'),Buffer.from(url.split(',')[1],'base64'));

// Exercise the real help panel through both input paths, not a separate gallery.
async function checkHelp(page,phone,width){
  if(phone){
    await page.locator('#phoneMore').tap();
    await page.locator('[data-panel="helpPanel"]').tap();
  }else await page.locator('#btnHelp').click();
  const panel=page.locator('#helpPanel.open');
  await panel.waitFor({state:'visible'});
  const header=panel.locator('h4').filter({hasText:'Boss 机制与反制'});
  await header.evaluate(node=>node.scrollIntoView({block:'start',behavior:'instant'}));
  const cards=await page.evaluate(async()=>{
    const rows=[];
    for(const el of document.querySelectorAll('#helpBody [data-boss-counter]')){
      const id=el.dataset.bossCounter,def=BossEncounters.defs[id],img=el.querySelector('img');
      await img.decode();
      const expected=BOSS_DEFS[id].name+' · '+def.name+'：蓄力'+def.windup+'秒。'+def.hint;
      const check=document.createElement('canvas');check.width=check.height=100;
      EnemyArt.preview(check.getContext('2d'),id,50,50,26);
      const copy=el.querySelector('.boss-counter-tip');
      rows.push({id,text:el.textContent===expected,same:img.src===check.toDataURL(),
        font:parseFloat(getComputedStyle(copy).fontSize),decorative:!!img.closest('[aria-hidden=true]'),
        overflow:Math.max(el.scrollWidth-el.clientWidth,copy.scrollWidth-copy.clientWidth)});
    }
    return rows;
  });
  assert.equal(cards.length,5);
  for(const row of cards){
    assert.ok(row.text&&row.same&&row.decorative,row.id+' preserves counterplay text and battlefield identity');
    assert.ok(row.overflow<=1&&row.font>=(phone?13:12),row.id+' readable counter card');
  }
  const capture=part=>panel.screenshot({path:path.join(out,width+'-guide-'+part+'.png'),animations:'disabled'});
  await capture('first');
  const last=panel.locator('[data-boss-counter="final"]');
  await last.evaluate(node=>node.scrollIntoView({block:'end',behavior:'instant'}));
  await capture('last');
  const visible=await last.evaluate(node=>{
    const box=node.getBoundingClientRect(),list=$('helpBody').getBoundingClientRect();
    return box.top>=list.top-1&&box.bottom<=list.bottom+1;
  });
  assert.ok(visible,'last card reachable by scrolling');
  await page.locator('#helpClose').click();
  await panel.waitFor({state:'hidden'});
  return cards;
}

function inspectPortraits(){
  const ids=Object.keys(BOSS_DEFS),shapes={},overlap={},samples=[];
  const image=n=>{
    const box=document.createElement('canvas');box.width=box.height=n;
    return box.getContext('2d',{willReadFrequently:true});
  };
  const large=image(160),small=image(18);
  function draw(id,phase,hitFlash){
    large.clearRect(0,0,160,160);
    EnemyArt.draw(large,{type:'boss',boss:true,bossKey:id,def:BOSS_DEFS[id],x:80,y:80,
      state:'idle',r:40,phase,hitFlash,alpha:1},0,0,{motion:false,flash:1});
    const pixels=large.getImageData(58,58,44,44).data,lum=[];
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i+3]>200)lum.push(.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]);
    }
    lum.sort((a,b)=>a-b);
    return Math.round(lum[Math.floor(lum.length*.9)]-lum[Math.floor(lum.length*.1)]);
  }
  function silhouette(){
    small.clearRect(0,0,18,18);small.imageSmoothingQuality='high';
    small.drawImage(large.canvas,0,0,18,18);
    const bytes=small.getImageData(0,0,18,18).data;
    return Array.from({length:324},(_,i)=>bytes[i*4+3]>=128);
  }
  const iou=(p,q)=>+(p.filter((v,i)=>v&&q[i]).length/p.filter((v,i)=>v||q[i]).length).toFixed(3);
  for(const id of ids)for(const [phase,def]of BOSS_DEFS[id].phases.entries()){
    const before=draw(id,phase,0),shape=silhouette(),after=draw(id,phase,.12);
    samples.push({id,phase:def.name,before,after,retained:iou(shape,silhouette())});
    if(phase===0)shapes[id]=shape;
  }
  for(const [i,a]of ids.entries())for(const b of ids.slice(i+1))overlap[a+'-'+b]=iou(shapes[a],shapes[b]);
  return {samples,overlap};
}

// Compare actual sprites to an identical no-cue drawing, then consume the
// existing simulation's full cast. The three bells have no independent timer.
function encounter({id,wave,saveNative,cycle=0}){
  newGame();paused=true;SFX.on=false;G.experience='combat';G.state='build';G.wave=wave-1;
  G.gold=1000;G.power=300;G.waveTransition=null;G.tipTimer=0;updateWavePreview();
  const sameForecast=$('forecastEnemies').querySelector('.forecast-boss img')?.src===
    document.querySelector('[data-boss-counter="'+id+'"] img').src;
  G.state='wave';G.wave=wave;
  const e=spawnEnemy(id,wave,1);
  e.x=245;e.y=LANES[1].doorY;e.speed=0;e.encounter.cooldown=0;e.encounter.cycle=cycle;
  updateEnemies(.01);
  const tile=document.createElement('canvas');tile.width=tile.height=192;
  const c=tile.getContext('2d',{willReadFrequently:true});
  function sample(obj,time=0){
    c.clearRect(0,0,192,192);
    EnemyArt.draw(c,{...obj,x:96,y:96},time,1/60,{motion:false,flash:1});
    return c.getImageData(0,0,192,192).data;
  }
  const equals=(a,b)=>a.every((v,i)=>v===b[i]);
  const normal=()=>sample({...e,encounter:null});
  const snapshot=()=>JSON.stringify([G.wave,G.gold,G.power,G.stats,G.doors,G.bed,G.enemies,G.buff]);
  const beats=[];
  while(enemyCastCue(e)&&beats.length<4){
    // Exclude unrelated spawn toasts and particles from the diagnostic crop.
    G.parts=[];G.effects=[];G.texts=[];G.upgradeFx=[];G.tipTimer=0;shake=flash=0;
    const cue=enemyCastCue(e),before=snapshot(),ordinary=normal(),random=Math.random;
    const labels=[],print=ctx.fillText,frame={cue:cue.label,lane:cue.lane};
    try{
      Math.random=()=>{throw Error('boss identity consumed gameplay randomness');};
      const active=sample(e),warm=EnemyArt.stats().builds;
      frame.reduced=equals(active,sample(e,7.2));
      frame.guarded=equals(ordinary,sample({...e,phaseBarrier:1}))&&equals(ordinary,sample({...e,stun:1}));
      const freeze=G.buff.freeze;
      try{G.buff.freeze=1;frame.frozen=equals(ordinary,sample(e));}finally{G.buff.freeze=freeze;}
      frame.warm=EnemyArt.stats().builds-warm;
      let pixels=0,sum=0;
      for(let i=0;i<active.length;i+=4){
        const delta=.2126*(active[i]-ordinary[i])+.7152*(active[i+1]-ordinary[i+1])+.0722*(active[i+2]-ordinary[i+2]);
        if(Math.abs(delta)>32){pixels++;sum+=(i>>2)%192-96;}
      }
      frame.changed=pixels;frame.x=Math.round(sum/Math.max(1,pixels));
      ctx.fillText=function(text,...args){labels.push(String(text));return print.call(this,text,...args);};
      render(1/60);hudT=0;updateHUD(1);
      frame.timer=labels.includes(cue.label+' · '+cue.left.toFixed(1)+'s');
      frame.route=labels.some(t=>t.startsWith('第 '+(cue.lane+1)+' 路 · '));
      frame.hud=$('bbPhase').textContent.includes(cue.label);
      if(saveNative)frame.native=cv.toDataURL();
      frame.same=before===snapshot();
    }finally{Math.random=random;ctx.fillText=print;}
    beats.push(frame);
    BossEncounters.update(e,cue.left+.0001,false);
  }
  return {id,sameForecast,beats,cleared:!e.encounter.cast&&equals(normal(),sample(e)),casts:e.encounter.casts};
}

async function interruptOnPhone(page,width){
  const shown=await page.evaluate(()=>{
    newGame();G.experience='combat';paused=true;SFX.on=false;G.wave=60;G.state='wave';
    const boss=spawnEnemy('final',60,1);boss.x=245;boss.y=LANES[1].doorY;boss.speed=0;
    boss.encounter.cooldown=0;boss.encounter.cycle=1;updateEnemies(.01);
    G.parts=[];G.effects=[];G.texts=[];G.tipTimer=0;G.waveTransition=null;
    hudT=0;render(1/60);updateHUD(1);
    const el=$('phoneThreat'),text=el.textContent,range=document.createRange();
    range.setStart(el.firstChild,0);range.setEnd(el.firstChild,text.indexOf('秒')+1);
    return {text,danger:el.dataset.danger,visible:range.getBoundingClientRect().right<=el.getBoundingClientRect().right+1};
  });
  assert.ok(shown.visible&&shown.danger==='true'&&shown.text.includes('三声终钟 1/3'));
  await page.screenshot({path:path.join(out,width+'-countdown.png')});
  await page.locator('#phoneSkills').tap();
  await page.locator('[data-skill="freeze"]').tap();
  const cleared=await page.evaluate(()=>{
    updateEnemies(.02);hudT=0;updateHUD(1);
    const boss=G.enemies.find(e=>e.boss);
    return !enemyCastCue(boss)&&boss.encounter.interrupts===1&&!$('phoneThreat').textContent.includes('三声终钟');
  });
  assert.ok(cleared,'actual freeze input clears countdown');
  return {shown,cleared};
}

async function exercise(browser,width,height,phone,large){
  const page=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:1,reducedMotion:'reduce'});
  const errors=[],report={width,height,large};
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
  try{
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await page.locator('[data-experience="combat"]').click();
    await page.locator(phone?'#phoneMenuStart':'#btnStart').click();await page.locator('#tutorialSkip').click();
    await page.waitForFunction(phone=>!!G?.bed&&(!phone||TouchControls.playing()),phone);
    await page.evaluate(large=>{
      paused=true;SFX.on=false;Music.setEnabled(false);Graphics.set('low',false);
      Accessibility.set('textSize',large?'large':'normal');Accessibility.set('uiEffects','simple');
    },large);
    report.cards=await checkHelp(page,phone,width);
    if(phone)report.interrupt=await interruptOnPhone(page,width);
    else{
      report.measurements=await page.evaluate(inspectPortraits);
      assert.equal(report.measurements.samples.length,16);
      for(const r of report.measurements.samples){
        assert.ok(r.retained>=.9,'hit keeps its original silhouette');
        assert.ok(r.after>=100&&r.after>=.75*r.before,'visible central ink after a normal hit '+JSON.stringify(r));
      }
      assert.ok(Math.max(...Object.values(report.measurements.overlap))<.74,'small colourless masks remain distinct');
      report.bosses=[];
      for(const [id,wave]of Object.entries({lord:5,abyss:10,machine:15,void:20,final:60})){
        const r=await page.evaluate(encounter,{id,wave,saveNative:true});
        assert.ok(r.sameForecast&&r.cleared&&r.casts===1,id+' uses forecast art and clears after its actual cast');
        assert.equal(r.beats.length,id==='final'?3:1);
        for(const [i,beat]of r.beats.entries()){
          save(id+'-'+(i+1),beat.native);delete beat.native;
          assert.ok(beat.same&&beat.reduced&&beat.warm===0,id+' stable and non-mutating');
          assert.ok(beat.guarded&&beat.frozen&&beat.changed>30,id+' marks only live, visible warnings');
          assert.ok(beat.timer&&beat.hud,id+' keeps both countdowns');
          if(id==='machine'||id==='final')assert.ok(beat.route,id+' retains the real numbered lane');
        }
        if(id==='final'){
          const [a,b,c]=r.beats;
          assert.ok(a.x< -30&&Math.abs(b.x)<5&&c.x>30,'bell order follows beats, not paint time');
        }
        report.bosses.push(r);
      }
      // Later casts begin on another lane. Chime identity is the beat,
      // whereas the separate route number must remain the actual lane.
      report.rotations=[];
      for(const cycle of [1,2]){
        const extra=await page.evaluate(encounter,{id:'final',wave:60,cycle,saveNative:cycle===1});
        if(cycle===1)for(const [j,beat]of extra.beats.entries()){
          save('offset-'+(j+1),beat.native);delete beat.native;
        }
        assert.deepEqual(extra.beats.map(b=>b.lane),[cycle,(cycle+1)%3,(cycle+2)%3]);
        assert.deepEqual(extra.beats.map(b=>b.x),report.bosses.at(-1).beats.map(b=>b.x));
        assert.ok(extra.cleared&&extra.beats.every(b=>b.route&&b.timer&&b.same));
        report.rotations.push(extra);
      }
    }
    assert.equal(await page.evaluate(()=>G.loopErrors||0),0);
    assert.deepEqual(errors,[]);return report;
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try{
    const runs=[];
    for(const args of [[1440,900,false,false],[390,844,true,false],[320,568,true,true],[844,390,true,true]]){
      runs.push(await exercise(browser,...args));console.log(args[0]+' guide ok');
    }
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({browser:browser.version(),runs},null,2));
    console.log('Five Boss identities, 16 phase flashes, five real casts and three final beats passed');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
