// node build.js && [RENDER_BASELINE_HTML=... CHROMIUM_EXECUTABLE=...] node tests/enemy-hotloop.browser.test.js
// An optional prior offline HTML is run in a separate, isolated browser context.
// Timings isolate observer bookkeeping, not canvas raster time, FPS or hardware.
require('./browser-env');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {pathToFileURL} = require('node:url');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'artifacts', 'render-hotloop');
const sha = value => createHash('sha256').update(value).digest('hex');
fs.mkdirSync(out, {recursive:true});

async function check(browser, input, label) {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto(pathToFileURL(input).href);
  const result = await page.evaluate(() => {
    let seed=424242;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const forbid=()=>{throw Error('Drawing consumed combat RNG');};
    Math.random=random;
    newGame();G.experience='combat';paused=true;SFX.on=false;Music.setEnabled(false);
    G.wave=30;G.state='wave';G.spawnQueue=[];G.bossQueue=[];G.enemies=[];
    for(let i=0;i<95;i++){
      const e=spawnEnemy(i%2?'grunt':'swarm',30,i%3);
      e.x=68+(i%10)*95;e.y=90+Math.floor(i/10)*57;e.state='walk';
    }
    const snapshot=()=>JSON.stringify({gold:G.gold,power:G.power,souls:G.souls,stats:G.stats,
      enemies:G.enemies,bed:G.bed,doors:G.doors});
    const initial=snapshot();
    Math.random=forbid;
    drawEnemies();
    const count={assign:0,set:0,delete:0};
    const a=Object.assign,s=Map.prototype.set,d=Map.prototype.delete;
    Object.assign=function(...args){count.assign++;return a(...args);};
    Map.prototype.set=function(...args){count.set++;return s.apply(this,args);};
    Map.prototype.delete=function(...args){count.delete++;return d.apply(this,args);};
    try{drawEnemies();}finally{Object.assign=a;Map.prototype.set=s;Map.prototype.delete=d;}
    const opts={game:G,motion:true},batch=n=>{
      const t=performance.now();
      for(let i=0;i<n;i++)EnemyArt.observe(ctx,G.enemies,0,1/60,opts);
      return (performance.now()-t)*1000/n;
    };
    const builds=EnemyArt.stats().builds;
    batch(1200);
    const timing=Array.from({length:11},()=>batch(1300));
    if(initial!==snapshot() || builds!==EnemyArt.stats().builds)throw Error('Unstable warmed enemy state');
    const frames={};
    function draw(name,dt=1/60){
      const before=snapshot();
      T+=dt;_frameDt=dt;
      ctx.save();ctx.setTransform(1,0,0,1,0,0);
      ctx.fillStyle='#0a1823';ctx.fillRect(0,0,cv.width,cv.height);drawEnemies();ctx.restore();
      if(before!==snapshot())throw Error('Rendering changed gameplay: '+name);
      frames[name]={png:cv.toDataURL(),stats:EnemyArt.stats()};
    }
    draw('crowd');
    Math.random=random;
    for(let i=0;i<90;i++){
      step(1/60);
      Math.random=forbid;drawEnemies();Math.random=random;
    }
    const simulated=snapshot(), finalSeed=seed;
    const boss=spawnEnemy('final',60,1);
    boss.x=1070;boss.y=360;boss.phase=2;boss.hitFlash=.11;
    Math.random=forbid;
    G.enemies[0].burnT=1;G.enemies[1].poison=2;G.enemies[2].stun=1;
    draw('boss');
    // One kill off its last drawn coordinate, one non-death removal, a duplicate
    // identity and a replacement; equal list length must not mask removals.
    const victim=G.enemies.shift();victim.dead=true;victim.x=1140;
    G.enemies.shift();
    G.enemies.push(G.enemies[0],{...G.enemies[1],x:935,y:445});
    draw('swap');
    G.enemies.pop();G.enemies.pop();
    boss.dead=true;boss.x=0;
    Graphics.set('low',false);draw('reduced',.1);
    Graphics.set('medium',false);draw('fade',.1);
    draw('expired',.25);
    for(const e of G.enemies.slice(0,60))e.dead=true;
    draw('cap');
    Math.random=random;newGame();Math.random=forbid;
    draw('reset');
    const cache=[];
    function texture(i,boss){
      EnemyArt.draw(ctx,{type:'grunt',boss,bossKey:'final',def:{color:'#'+(0x234500+i).toString(16)},
        x:96,y:96,r:28,phase:0,alpha:1},0,0,{motion:false});
      return EnemyArt.stats();
    }
    // Saturate the entry count with regular textures, then the byte budget
    // with Bosses. In each case a refreshed entry must outlive its neighbour.
    for(const boss of [false,true]){
      const n=boss?Math.floor(8e6/(160*160*8)):64;
      for(let i=0;i<n;i++)texture(i,boss);
      const base=texture(0,boss).builds;
      const delta=[n,0,1].map(i=>texture(i,boss).builds-base);
      cache.push({boss,delta,stats:EnemyArt.stats()});
    }
    return {frames,cache,simulated,finalSeed,count,timing};
  });
  await page.close();
  assert.deepEqual(errors,[]);
  const {frames,cache,simulated,finalSeed,count,timing}=result;
  for(const [name,frame] of Object.entries(frames)){
    const buffer=Buffer.from(frame.png.split(',')[1],'base64');
    frame.sha256=sha(buffer);delete frame.png;
    fs.writeFileSync(path.join(out,label+'-'+name+'.png'),buffer);
  }
  for(const c of cache){
    assert.deepEqual(c.delta,[1,1,2],'LRU eviction order');
    assert.ok(c.stats.bytes<=8e6 && c.stats.entries<=64);
  }
  assert.equal(frames.crowd.stats.observed,95);
  assert.equal(frames.swap.stats.deaths,1);
  assert.equal(frames.swap.stats.observed,frames.boss.stats.observed-1);
  assert.equal(frames.reduced.stats.deaths,2);
  assert.equal(frames.fade.stats.deaths,2);
  assert.equal(frames.expired.stats.deaths,0);
  assert.equal(frames.cap.stats.deaths,40);
  assert.equal(frames.reset.stats.deaths,0);
  assert.equal(frames.reset.stats.observed,0);
  assert.equal(new Set(Object.values(frames).map(f=>f.sha256)).size,Object.keys(frames).length);
  return {visuals:{frames,cache},simulation:{sha256:sha(simulated),seed:finalSeed,steps:90},
    timing,observerMedianUs:timing.slice().sort((a,b)=>a-b)[5],count};
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
  try{
    const report={chromium:browser.version()};
    if(process.env.RENDER_BASELINE_HTML)
      report.base=await check(browser,path.resolve(process.env.RENDER_BASELINE_HTML),'base');
    report.test=await check(browser,path.join(root,'index.html'),'test');
    fs.writeFileSync(path.join(out,'validation.json'),JSON.stringify(report,null,2));
    assert.deepEqual(report.test.count,{assign:0,set:0,delete:0},'steady frame map/assignment churn');
    if(report.base){
      assert.deepEqual(report.test.simulation,report.base.simulation,'fixed-step state and combat RNG');
      assert.deepEqual(report.test.visuals,report.base.visuals,'pixels and cache statistics');
    }
    for(const [key,{count,observerMedianUs}] of Object.entries(report).filter(([k])=>k!=='chromium'))
      console.log(key,JSON.stringify(count),observerMedianUs.toFixed(2)+' us/observe');
    console.log('PASS: 95-enemy warm frame, 90 simulation steps, 8 canvases, death lifecycle, both LRU budgets.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
