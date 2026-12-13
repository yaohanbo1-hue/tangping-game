// node build.js && node tests/night-phases.browser.test.js
// Campaign checkpoints are renderer fixtures, not a claim of a 60-wave run.
require('./browser-env');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts','night-phases');
fs.mkdirSync(out,{recursive:true});
const save=(name,url)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64'));

async function exerciseAtlas(page) {
  const atlas=await page.evaluate(()=>{
    const shots=document.createElement('canvas');shots.width=1600;shots.height=704;
    const paint=shots.getContext('2d');
    const scratch=document.createElement('canvas');scratch.width=W;scratch.height=H;
    const target=scratch.getContext('2d',{willReadFrequently:true});
    const labels={rain:'雨窗',tide:'夜潮',dawn:'余晖',eclipse:'终蚀',loop:'回环'};
    const expected=[[1,'rain'],[2,'rain'],[24,'rain'],[25,'tide'],[26,'tide'],[54,'tide'],
      [55,'dawn'],[56,'dawn'],[59,'dawn'],[60,'eclipse'],[61,'loop'],[62,'loop'],[95,'loop'],[1,'rain']];
    const state=()=>JSON.stringify([G.gold,G.power,G.bed,G.enemies,G.doors,G.stats,G.tech,G.buildings]);
    const sample=t=>{
      SceneArt.drawBase(target);SceneArt.drawWeather(target,t,false);
      const rgba=target.getImageData(ROOM_X0,ARENA_TOP,ROOM_X1-ROOM_X0,ARENA_BOT-ARENA_TOP).data;
      let hash=2166136261;
      for(let i=0;i<rgba.length;i+=4){
        hash=Math.imul(hash^rgba[i],16777619);
        hash=Math.imul(hash^rgba[i+1],16777619);
        hash=Math.imul(hash^rgba[i+2],16777619);
      }
      return hash>>>0;
    };
    const signature={},events=[],shortRun=[],mutations=new MutationObserver(()=>{});
    for(const rail of document.querySelectorAll('#hud,#phoneHud'))mutations.observe(rail,{attributes:true});
    G.wave=1;G.mode='unlimited';G.winWave=60;G.state='wave';
    SceneArt.drawBase(ctx);mutations.takeRecords();
    const originalRandom=Math.random,create=document.createElement;
    let allocations=0,stable=true,unchanged=true,staticWrites=0,j=0;
    const before=state();
    try{
      Math.random=()=>{throw Error('scene used game randomness');};
      document.createElement=function(tag,...args){
        if(tag==='canvas')allocations++;
        return create.call(this,tag,...args);
      };
      for(const [wave,key] of expected){
        G.wave=wave;const previous=SceneArt.stats();
        SceneArt.drawBase(ctx);
        const stats=SceneArt.stats(),hash=sample(0);
        stable=stable && hash===sample(17.5) && (!(key in signature)||signature[key]===hash);
        mutations.takeRecords();
        for(let i=0;i<24;i++){SceneArt.drawBase(ctx);SceneArt.drawWeather(ctx,i*.2,false);}
        staticWrites+=mutations.takeRecords().length;
        const hud=document.getElementById('hud').dataset.nightPhase;
        events.push({wave,key,phase:stats.phase,hud,hash,delta:stats.builds-previous.builds,
          expected:previous.phase===key?0:1,bytes:stats.bytes,warm:SceneArt.stats().builds-stats.builds});
        if(!(key in signature)&&j<4){
          for(const L of LANES)SceneArt.drawDoor(target,L,G.doors[L.i],0,0,false);
          SceneArt.drawBed(target,G.bed,0,0,false);
          const x=j%2*800,y=Math.floor(j/2)*352;
          paint.fillStyle='#0e202c';paint.fillRect(x,y,800,352);
          paint.fillStyle='#f3d398';paint.font='bold 17px sans-serif';
          paint.fillText('第 '+wave+' 波   ·   '+labels[key],x+20,y+24);
          paint.drawImage(scratch,0,HUD_H,W,ARENA_BOT-HUD_H+6,x,y+34,800,318);j++;
        }
        signature[key]=hash;
      }
      // The existing short-campaign modifier has its own final encounter.
      G.winWave=30;G.mode='limited';
      for(const wave of [29,30,1]){
        G.wave=wave;SceneArt.drawBase(ctx);shortRun.push(SceneArt.stats().phase);
      }
      G.winWave=60;G.mode='unlimited';
      unchanged=before===state();
    }finally{
      Math.random=originalRandom;document.createElement=create;mutations.disconnect();
    }
    return {events,signature,shortRun,allocations,staticWrites,stable,unchanged,grid:shots.toDataURL()};
  });
  save('chapter-grid',atlas.grid);delete atlas.grid;
  for(const step of atlas.events){
    assert.equal(step.phase,step.key,'act at wave '+step.wave);
    assert.equal(step.hud,step.key,'HUD at wave '+step.wave);
    assert.equal(step.delta,step.expected,'exactly one repaint per act switch');
    assert.equal(step.warm,0,'no background rebuild during repeated frames');
    assert.ok(step.bytes<4100000,'the same single scene texture budget');
  }
  assert.equal(new Set(Object.values(atlas.signature)).size,5,'five distinct floor paintings');
  assert.deepEqual(atlas.shortRun,['tide','eclipse','rain'],'the 30-wave modifier respects its own finale');
  assert.equal(atlas.allocations,0,'no additional canvas allocations when the chapter changes');
  assert.equal(atlas.staticWrites,0,'no rail mutations on stable frames');
  assert.ok(atlas.stable && atlas.unchanged,'reduced-motion frames repeat exactly and gameplay is unchanged');
  return atlas;
}

async function portraits(page) {
  const variants=await page.evaluate(async()=>{
    const results=[];
    for(const key of BUILD_KEYS)for(const branch of [null,'a','b']){
      const holder=document.createElement('div');holder.innerHTML=UiArt.building(key,branch);
      const img=holder.firstElementChild;await img.decode();const n=img.naturalWidth;
      const tile=document.createElement('canvas');tile.width=tile.height=n;
      const context=tile.getContext('2d');context.drawImage(img,0,0);
      const data=context.getImageData(0,0,n,n).data;
      let margin=n,ink=0;
      for(let i=3;i<data.length;i+=4)if(data[i]){
        const x=(i>>2)%n,y=Math.floor((i>>2)/n);
        margin=Math.min(margin,x,y,n-1-x,n-1-y);ink++;
      }
      results.push({key,branch,margin,ink});
    }
    return results;
  });
  assert.equal(variants.length,48);
  for(const v of variants)assert.ok(v.margin>=1&&v.ink>250,'unclipped preview '+JSON.stringify(v));
  return variants;
}

async function forecast(page,width,height,phone,shot) {
  const portrait=phone&&height>width;
  const result=await page.evaluate(portrait=>{
    const box=$('wavePreview'),map=$('phoneRoomMap'),b=cv.getBoundingClientRect();
    const offset=()=>map&&[map.offsetLeft,map.offsetTop,map.offsetWidth].join('/');
    const before=offset(),issues=[];
    G.mode='unlimited';G.winWave=60;G.state='build';G.prepTimer=16;
    const waves=[...Array.from({length:61},(_,i)=>i+1),65,70,75,100,120,250,500];
    let tallest=0;
    for(const wave of waves){
      G.wave=wave-1;updateWavePreview();
      const rect=box.getBoundingClientRect();
      tallest=Math.max(tallest,box.offsetHeight);
      if(box.scrollWidth>box.clientWidth+1||box.offsetHeight<1)issues.push(['clip',wave]);
      if(portrait){
        if(box.parentElement!==$('phoneGuide')||before!==offset()||box.offsetTop<map.offsetTop+map.offsetHeight)
          issues.push(['map overlap',wave]);
      }else if((rect.right-b.left)*W/b.width>ROOM_X0-40||(rect.bottom-b.top)*H/b.height>LANES[0].y1)
        issues.push(['outside empty corridor',wave]);
    }
    G.wave=59;hudT=0;updateHUD(1);render(1/60);
    return {issues,count:waves.length,tallest,boss:box.querySelector('.forecast-boss')?.textContent.trim(),
      hintPx:parseFloat(getComputedStyle($('forecastHint')).fontSize)};
  },portrait);
  assert.deepEqual(result.issues,[],'forecast must not obscure any of the build cells or doors');
  assert.ok(result.boss,'final encounter preserved');
  if(portrait){
    assert.ok(result.hintPx>=12,'device-size hint');
    await page.locator('#forecastHint').scrollIntoViewIfNeeded();
    const dock=await page.locator('#phoneDock').boundingBox(),hint=await page.locator('#forecastHint').boundingBox();
    assert.ok(hint.y+hint.height<dock.y,'readable by scrolling without dock occlusion');
  }
  await shot('prep60');
  if(portrait){
    await page.setViewportSize({width:height,height:width});
    await page.locator('#wrap>#wavePreview').waitFor({state:'visible'});
    await page.setViewportSize({width,height});
    await page.locator('#phoneGuide>#wavePreview').waitFor({state:'visible'});
    assert.equal(await page.locator('#wavePreview').count(),1,'one live forecast survives rotation');
    await page.evaluate(()=>{$('phoneGuide').scrollTop=0;});
  }
  await page.evaluate(()=>{G.state='wave';G.wave=1;hudT=0;updateHUD(1);render(1/60);});
  return result;
}

async function exercise(browser,width,height,phone,large) {
  const name=width+'x'+height+(large?'-simple-large':'-full');
  const page=await browser.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone,
    deviceScaleFactor:1,reducedMotion:large?'reduce':'no-preference'});
  const shot=part=>page.screenshot({path:path.join(out,name+'-'+part+'.png')});
  const errors=[],report={name};
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(12000);
  try{
    await page.goto(pathToFileURL(path.join(root,large?'shoudengren.html':'index.html')).href);
    await page.locator('[data-experience="combat"]').click();
    await page.locator(phone?'#phoneMenuStart':'#btnStart').click();await page.locator('#tutorialSkip').click();
    await page.waitForFunction(phone=>!!G?.bed&&(!phone||TouchControls.playing()),phone);
    await page.evaluate(large=>{
      paused=true;SFX.on=false;Music.setEnabled(false);G.tipTimer=0;G.waveTransition=null;
      Accessibility.set('textSize',large?'large':'normal');
      Accessibility.set('uiEffects',large?'simple':'full');Graphics.set(large?'low':'high',false);
      G.gold=10000;G.state='wave';G.wave=1;hudT=0;updateHUD(1);render(1/60);
    },large);
    if(!phone&&!large){report.atlas=await exerciseAtlas(page);report.portraits=await portraits(page);}
    report.forecast=await forecast(page,width,height,phone,shot);
    // With no dialogue active, every cell centre should target the game, not
    // the decorative stage. Also exercise a real selection/purchase on screen.
    report.cells=await page.evaluate(()=>{
      const bounds=cv.getBoundingClientRect(),covered=[];
      for(let r=0;r<ROWS;r++)for(let col=0;col<COLS;col++){
        const x=bounds.left+(ROOM_X0+(col+.5)*CW)*bounds.width/W;
        const y=bounds.top+(ARENA_TOP+(r+.5)*CH)*bounds.height/H;
        if(document.elementFromPoint(x,y)!==cv) covered.push([col,r,document.elementFromPoint(x,y)?.id]);
      }
      return {covered};
    });
    assert.deepEqual(report.cells.covered,[],name+' unobstructed room centres');
    if(phone){
      await page.locator('#phoneBuild').tap();
      await page.locator('[data-build="miner"]').tap();
    }else await page.locator('#buildBar [data-k="miner"]').click();
    const xy=await page.evaluate(()=>{
      const b=cv.getBoundingClientRect();
      return {x:b.left+(ROOM_X0+.5*CW)*b.width/W,y:b.top+(ARENA_TOP+2.5*CH)*b.height/H};
    });
    if(phone&&height>width)await page.locator('[data-room-cell][data-col="0"][data-row="2"]').tap();
    else if(phone)await page.touchscreen.tap(xy.x,xy.y);
    else await page.mouse.click(xy.x,xy.y);
    assert.equal(await page.evaluate(()=>G.grid[2*COLS]?.type),'miner',name+' real target reached');
    await page.evaluate(()=>{
      cancelSelection();G.gold=G.power=1e6;G.souls=500;
      for(const [type,col,row] of [['generator',0,0],['amp',0,1],['repair',0,3],['shield',0,4],['bank',1,2]])tryBuild(type,col,row);
      for(const b of G.buildings){b.animY=0;b.animBounce=0;}
      G.gold=300;G.power=220;G.souls=14;G.texts=[];G.effects=[];G.parts=[];G.upgradeFx=[];shake=0;
      G.mode='unlimited';G.winWave=60;G.state='wave';
    });
    for(const wave of [1,25,55,60,61]){
      const scene=await page.evaluate(wave=>{
        G.wave=wave;G.enemies=[];G.spawnQueue=[];G.bossQueue=[];
        G.bed.hp=G.bed.maxHp;G.doors[1].hp=G.doors[1].maxHp;G.doors[1].broken=false;
        if(wave===60){
          const boss=spawnEnemy('final',60,1);boss.x=250;BossEncounters.plan(boss);
          G.doors[1].hp=0;G.doors[1].broken=true;G.bed.hp=G.bed.maxHp*.25;
        }else for(const lane of [0,1,2]){
          const e=spawnEnemy('grunt',wave,lane);e.x=185+lane*46;
        }
        G.texts=[];G.effects=[];G.parts=[];G.tipTimer=0;G.waveTransition=null;shake=0;
        hudT=0;updateHUD(1);render(1/60);
        const rails=[...document.querySelectorAll('#hud,#phoneHud')].map(el=>el.dataset);
        return {ray:SceneArt.stats().phase,critical:rails.every(r=>r.bedCritical==='true'),
          aligned:rails.every(r=>r.nightPhase===SceneArt.stats().phase),
          casting:document.getElementById('bossBar').dataset.casting||'unmarked',
          boss:document.getElementById('bossBar').dataset.boss||'',
          danger:document.getElementById('phoneThreat')?.dataset.danger,motion:sceneMotion()};
      },wave);
      assert.ok(scene.aligned && scene.critical===(wave===60),name+' threat rail '+wave);
      if(large)assert.equal(scene.motion,false,'reduced motion disables ambience');
      if(wave===60){
        if(phone)assert.equal(scene.danger,'true');
        if(scene.casting!=='unmarked'){
          assert.equal(scene.casting,'true','active warning receives priority');
          assert.equal(scene.boss,'final');
        }
        await page.locator('#bossBar.show').waitFor({state:'attached'});
        await page.waitForFunction(()=>getComputedStyle(document.getElementById('bossBar')).opacity==='1');
        const bounds=await page.evaluate(()=>{
          const b=cv.getBoundingClientRect(),rail=$('bossBar'),rect=rail.getBoundingClientRect();
          return {left:(rect.left-b.left)*W/b.width,right:(rect.right-b.left)*W/b.width,
            bottom:(rect.bottom-b.top)*H/b.height,center:ARENA_TOP+CH/2,
            overflow:rail.scrollWidth-rail.clientWidth,phase:$('bbPhase').textContent};
        });
        assert.ok(bounds.left>=489&&bounds.right<=1151,'first and last columns stay clear: '+JSON.stringify(bounds));
        assert.ok(bounds.bottom<bounds.center-5&&bounds.overflow<=1&&bounds.phase,'boss feed stays above room centres');
        scene.bar=bounds;
      }
      report['w'+wave]=scene;
      if(!phone||[25,60,61].includes(wave))await shot('w'+wave);
    }
    assert.deepEqual(errors,[],name+' no script exceptions');
    return report;
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try{
    const runs=[];
    for(const screen of [[1440,900,false,false],[1366,768,false,true],[390,844,true,false],[320,568,true,true],[844,390,true,true]]){
      const result=await exercise(browser,...screen);runs.push(result);console.log(result.name+' phase and room checks passed');
    }
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({browser:browser.version(),runs},null,2));
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
