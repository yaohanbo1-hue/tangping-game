// node build.js && node tests/three-knocks.browser.test.js
// Generated local game, regular mouse/keyboard and emulated touch. The Web
// Audio measurements below are rendered PCM, not a claim about physical audio.
require('./browser-env');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {setup}=require('./rain-room.browser.test');
const out=path.resolve(__dirname,'..','artifacts','rain-room');
async function enter(ctx) {
  await ctx.journal();await ctx.hit('#watchTabRoom');await ctx.hit('#watchEnterKnocks');
  assert.ok(await ctx.page.evaluate(()=>WatchUI.isLive()&&!document.getElementById('knockPanel').hidden));
}
async function route(browser,w,h,phone,large=false) {
  const ctx=await setup(browser,w,h,phone,'story',large);
  const {page,hit,snap,prop,finish}=ctx;
  await enter(ctx);
  await hit('#rainPause');
  const before=await page.evaluate(()=>{
    G.gold=5000;selectBuild('turret');
    globalThis.knockBoard=()=>JSON.stringify([G.buildings.length,G.gold,G.souls,G.prepTimer,G.skills,G.stats,G.storyState,selectedBuildKey,!!selected,paused]);
    return knockBoard();
  });
  await prop('clock');await prop('lamp');
  assert.equal(await page.locator('#knockPitch').textContent(),'低・中・高');
  await hit('#knockListen');assert.match(await page.locator('#rainInspection').textContent(),/静音/);
  await prop('door');await hit('#knockShine');
  assert.equal(await page.evaluate(()=>ThreeKnocks.view().stage),1,'an incorrect angle is recoverable');
  await hit('#knockHint');
  assert.equal(await page.locator('[data-rain-prop="window"][data-hint=true]').count(),1);
  const slider=page.locator('#knockBeam'),r=await slider.boundingBox();
  const x=r.x+.24*r.width,y=r.y+r.height/2;
  if(phone)await page.touchscreen.tap(x,y);
  else {
    await slider.focus();await page.keyboard.press('Home');await page.keyboard.press('ArrowRight');
    assert.equal(await slider.inputValue(),'1','keyboard adjusts the beam, not battle');
    await page.mouse.move(r.x+8,y);await page.mouse.down();await page.mouse.move(x,y,{steps:8});await page.mouse.up();
  }
  assert.equal(await page.evaluate(()=>ThreeKnocks.view().on),'window','native slider points the cone at the correct target');
  const layout=await page.evaluate(()=>{
    const panel=document.getElementById('knockPanel'),action=document.getElementById('knockShine').getBoundingClientRect();
    const b=panel.getBoundingClientRect(),scene=document.getElementById('rainStage');
    const marks=[...scene.querySelectorAll('button')].filter(el=>!el.hidden).map(el=>{
      const r=el.getBoundingClientRect();
      return [el.dataset.rainProp||el.id,r.width,r.height,el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))];
    });
    return {inner:panel.scrollWidth<=panel.clientWidth+1,visible:action.bottom<=b.bottom+1,marks};
  });
  assert.ok(layout.inner&&layout.visible&&layout.marks.every(([,w,h,ok])=>w>=44&&h>=44&&ok),JSON.stringify(layout));
  await snap('knock-beam');
  await hit('#rainReturn');await enter(ctx);
  assert.equal(await page.evaluate(()=>ThreeKnocks.view().on),'window','widening the view does not lose aim');
  await hit('#knockShine');assert.ok(await page.locator('#knockFirefly').isVisible());
  await prop('window');await snap('knock-letter');
  await hit('[data-knock-place="cat"]');await snap('knock-cat');
  assert.ok(await page.locator('#knockCat').isVisible());
  await hit('#ledgerPin');assert.ok(await page.locator('#knockCat').isVisible(),'paper firefly stays in the ordinary room');
  await hit('#knockPin');await hit('#knockRefold');await hit('[data-knock-place="window"]');
  assert.ok(await page.locator('#knockCity').isVisible()&&!await page.locator('#knockCat').isVisible());
  await snap('knock-window');
  await hit('#knockReplay');await prop('lamp');await prop('window');
  await hit('#rainBook');await hit('#watchTabFinds');
  assert.equal(await page.locator('[data-knock-card]:enabled').count(),2);
  await hit('[data-knock-card="cat"]');assert.ok(await page.locator('#knockCat').isVisible());
  assert.equal(await page.locator('#knockReplay').isVisible(),false,'no edits in a memory');
  await hit('#knockContinue');
  assert.equal(await page.evaluate(()=>ThreeKnocks.view().on),'window');
  assert.equal(await page.evaluate(()=>knockBoard()),before,'no click-through, gameplay actions, spending or unpause');
  assert.ok(await page.evaluate(()=>NightLedger.view().stage===0&&RainPrints.view().step===0&&!HiddenSecrets.view().found));
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#rainRoom *')].every(el=>getComputedStyle(el).animationName==='none')));
  await hit('#rainReturn');await finish();
}

async function moving(browser,phone) {
  const ctx=await setup(browser,phone?844:1440,phone?390:900,phone),{page,hit,prop,snap,finish}=ctx;
  await page.evaluate(()=>{
    StoryFlow.setPlayback(false);G.gold=G.power=50000;G.wave=6;
    ['turret','frost','laser','flame','tesla','amp','poison','shield','sonic','bank'].forEach((k,i)=>tryBuild(k,Math.floor(i/5),i%5));
    startWave();G.waveTransition=null;G.doors[1].hp=170;
    for(let i=0;i<9;i++)spawnEnemy('brute',G.wave,i%3).x=40+i*22;
  });
  await enter(ctx);await prop('lamp');
  assert.equal(await page.locator('#knockPitch').textContent(),'中・高・中');
  await prop('clock');
  const start=await page.evaluate(()=>[G.waveTime,document.getElementById('rainLens').toDataURL()]);
  await page.waitForFunction(([t,pixels])=>G.waveTime>t+.15&&document.getElementById('rainLens').toDataURL()!==pixels,start);
  await snap('knock-battle');
  // Trigger the game's actual break routine during the optional activity.
  await page.evaluate(()=>{G.doors[2].hp=0;breakDoor(G.doors[2])});
  await page.waitForFunction(()=>document.getElementById('rainRoom').dataset.wind==='open');
  assert.ok(await page.locator('#knockDraft').isVisible()&&await page.locator('#knockWeather').textContent().then(t=>t.includes('下路破门')));
  assert.equal(await page.locator('#knockPitch').textContent(),'中・高・中','the first observation was pinned');
  await hit('#knockShine');assert.equal(await page.evaluate(()=>ThreeKnocks.view().twist),'draft');
  await snap('knock-wind');
  await prop('lamp');await hit('[data-knock-place="window"]');
  assert.match(await page.locator('#knockTail').textContent(),/没有灭/);
  await hit('#rainReturn');assert.ok(await page.evaluate(()=>!paused&&!WatchUI.isOpen()&&G.state==='wave'));
  await finish();
}

async function crossing(browser) {
  const ctx=await setup(browser,390,844,true),{page,hit,prop,finish}=ctx;
  await page.evaluate(()=>{StoryFlow.setPlayback(false);G.wave=2;G.prepTimer=60});
  await enter(ctx);await prop('lamp');await prop('door');
  assert.equal(await page.locator('#knockPitch').textContent(),'高・中・低');
  await page.evaluate(()=>G.prepTimer=.01);
  await page.waitForFunction(()=>G.state==='wave'&&G.wave===3);
  await hit('#knockShine');
  assert.ok(await page.evaluate(()=>ThreeKnocks.view().twist==='later'&&ThreeKnocks.view().target==='clock'));
  await prop('clock');await hit('[data-knock-place="cat"]');
  await page.evaluate(()=>{G.enemies=[];G.spawnQueue=[];G.bossQueue=[]});
  await page.waitForFunction(()=>document.getElementById('rainRoom').dataset.nextBeat==='true');
  assert.match(await page.locator('#knockTail').textContent(),/换班/);
  await finish();
}
async function combat(browser,phone) {
  const ctx=await setup(browser,phone?390:1440,phone?844:900,phone,'combat'),{page,journal,hit,finish}=ctx;
  await page.evaluate(()=>{G.wave=2;G.prepTimer=99;WatchUI.update(1)});
  await journal();await hit('#watchTabRoom');
  assert.equal(await page.locator('#watchEnterKnocks').isVisible(),false);
  await page.evaluate(()=>document.getElementById('watchEnterKnocks').click());
  await hit('#watchTabFinds');assert.equal(await page.locator('#watchKnockAlbum').isVisible(),false);
  await hit('#watchClose');
  assert.ok(await page.evaluate(()=>!document.getElementById('rainRoom')&&!WatchUI.isOpen()&&!paused&&!ThreeKnocks.view()));
  await finish();
}

async function audio(browser,lane) {
  const ctx=await setup(browser,1440,900,false),{page,hit,prop,finish}=ctx;
  await page.evaluate(n=>{G.wave=n;G.prepTimer=50},lane);
  await enter(ctx);await hit('#rainPause');await prop('lamp');
  const measurements=await page.evaluate(async lane=>{
    const player=document.getElementById('knockListen'),real=SFX.ctx,random=Math.random;
    const render=async mode=>{
      const rate=22050,context=new OfflineAudioContext(2,rate,rate);
      SFX.ctx=context;SFX.on=true;SFX.background=false;SFX.masterVolume=1;SFX.ambienceVolume=1;
      SFX._graph();
      if(mode==='half')SFX.setVolume('ambience',.5);
      if(mode==='muted')SFX.setEnabled(false);
      if(mode==='master')SFX.setVolume('master',0);
      if(mode==='ambient')SFX.setVolume('ambience',0);
      if(mode==='background')SFX.setBackground(true);
      if(mode==='door')G.doors[0].broken=true;
      if(mode==='bed')G.bed.hp=G.bed.maxHp*.2;
      if(mode==='boss')G.enemies.push({boss:true,dead:false});
      if(mode==='alert'||mode==='alert-alone')SFX.alert('final');
      if(mode==='deep')SFX.ambient(2);
      if(mode!=='alert-alone')player.click();
      const booked=[...SFX.voices].map(v=>v.bus);
      if(mode==='busy'){for(let i=0;i<20;i++)player.click();}
      if(mode==='interrupt'){
        G.doors[0].broken=true;WatchUI.update(.01);G.doors[0].broken=false;
      }
      if(mode==='deep')SFX.ambient(0);
      if(mode==='leave')document.getElementById('rainReturn').click();
      if(mode==='door')G.doors[0].broken=false;
      if(mode==='bed')G.bed.hp=G.bed.maxHp;
      if(mode==='boss')G.enemies.pop();
      const admitted=SFX.voices.size;
      const wave=await context.startRendering(),l=wave.getChannelData(0),r=wave.getChannelData(1);
      let left=0,right=0,peak=0,last=0;
      for(let i=0;i<rate;i++){
        left+=l[i]*l[i];right+=r[i]*r[i];
        peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
        if(Math.abs(l[i])>.0001||Math.abs(r[i])>.0001)last=i/rate;
      }
      const pitch=[];
      for(let b=0;b<3;b++){
        let crossings=0;
        const start=Math.floor(rate*(b*.25+.035));
        for(let i=start;i<start+rate*.145;i++)if(l[i-1]*l[i]<0)crossings++;
        pitch.push(crossings);
      }
      const result={mode,booked,admitted,left,right,peak,last,pitch,remaining:SFX.voices.size};
      if(mode==='full'){
        result.pcm=[];
        for(let i=0;i<rate;i++)result.pcm.push(Math.round(l[i]*32767),Math.round(r[i]*32767));
      }
      return result;
    };
    const rendered={};
    try{
      Math.random=()=>{throw Error('a caption or chime consumed combat randomness')};
      for(const mode of (lane?['full']:['full','half','muted','master','ambient','background','door','bed','boss','alert-alone','alert','busy','deep','interrupt','leave'])){
        rendered[mode]=await render(mode);
      }
    }finally{
      Math.random=random;SFX.stopAll();SFX.ctx=real;SFX._graph();SFX.setEnabled(false);
    }
    return rendered;
  },lane);
  const full=measurements.full;
  assert.ok(full.peak>.02&&full.peak<.2&&full.last>.7&&full.last<.9&&full.remaining===0);
  const [a,b,c]=full.pitch;
  if(lane===0){
    assert.ok(a<b&&b<c&&full.left>full.right*2);
    assert.ok(Math.abs(measurements.half.peak/full.peak-.25)<.0001,'ambient volume follows squared gain');
    for(const mode of ['muted','master','ambient','background','door','bed','boss','interrupt','leave']){
      assert.equal(measurements[mode].peak,0,mode+' should be silent');
      assert.equal(measurements[mode].admitted,0,mode+' no leftover voice');
    }
    assert.equal(measurements.alert.peak,measurements['alert-alone'].peak);
    assert.deepEqual(measurements.alert.booked,['ui','ui'],'boss cue keeps both voices');
    assert.deepEqual(measurements.busy.booked,['ambience']);assert.equal(measurements.busy.admitted,1);
    assert.deepEqual(measurements.deep.booked,['ambience'],'deep dream ambience is not stolen');
    assert.equal(measurements.deep.peak,0);
  }else if(lane===1)assert.ok(a<b&&b>c&&Math.abs(full.left-full.right)<.001);
  else assert.ok(a>b&&b>c&&full.right>full.left*2);
  await finish();return measurements;
}
function wav(samples){
  const bytes=Buffer.alloc(44+samples.length*2);
  bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);
  bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(2,22);
  bytes.writeUInt32LE(22050,24);bytes.writeUInt32LE(22050*4,28);bytes.writeUInt16LE(4,32);
  bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(samples.length*2,40);
  samples.forEach((sample,i)=>bytes.writeInt16LE(sample,44+i*2));return bytes;
}
(async()=>{
  const browser=await chromium.launch();
  try{
    if(!process.argv.includes('--audio-only')){
      for(const v of [[1440,900,false],[390,844,true],[320,568,true,true],[568,320,true,true],[844,390,true],[768,1024,true],[1024,768,false]]){
        await route(browser,...v);console.log('Three knocks: '+v[0]+'×'+v[1]+' mouse or touch, both endings passed');
      }
      for(const phone of [false,true]){await moving(browser,phone);await combat(browser,phone);}
      await crossing(browser);console.log('Three knocks: door break, transition, next-wave response and pure combat passed');
    }
    const audioReport=[],samples=[];
    for(let n=0;n<3;n++){
      const report=await audio(browser,n);
      samples.push(...report.full.pcm);delete report.full.pcm;audioReport.push(report);
    }
    fs.writeFileSync(path.join(out,'three-knocks-reference.wav'),wav(samples));
    fs.writeFileSync(path.join(out,'three-knocks-audio.json'),JSON.stringify(audioReport,null,2));
    console.log('Three knocks: PCM, pitch, stereo, level, mute, alert priority and voice disposal passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
