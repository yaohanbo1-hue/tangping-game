// SPDX-License-Identifier: Apache-2.0
// node build.js && node tests/drill-table.browser.test.js
// Offline desktop and touch tests against the two real static entry points.
require('./browser-env');
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts','drill');
fs.mkdirSync(out,{recursive:true});

function prepare(large) {
  Music.setEnabled(false);SFX.on=false;
  if(large){Accessibility.set('textSize','large');Accessibility.set('uiEffects','simple');}
  // Non-empty test profile and four existing slots, with significant formatting
  // differences. A read/parse/stringify overwrite would fail the byte check.
  Object.assign(META,{gold:791,pity:4,runs:3,best:23,inv:{guard:2},equipped:[],
    trialsCleared:['fixture'],runHistory:[{wave:23,mode:'limited'}],storySeen:[1]});
  saveMeta();
  for(const slot of [0,1,2,3]){
    const save=SaveSystem.capture();
    save.run.wave=9+slot;save.run.gold=323+slot;
    save.run.mode=slot%2?'limited':'endless';
    save.run.experience=slot%2?'story':'combat';
    localStorage.setItem(SaveSystem.KEY(slot),'  '+JSON.stringify(save)+'\n');
  }
  localStorage.setItem(SaveSystem.IDX,'[0,1,2,3]');
  localStorage.setItem('tangping_best','23');
  localStorage.setItem('tangping_cleared','1');
  const serialize=()=>({
    storage:JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])),
    memory:JSON.stringify(G),meta:JSON.stringify(META),
    menu:JSON.stringify({timeScale,paused,runeSeq,selectedBuildKey,LAST_SAVE}),
    journal:JSON.stringify([NightWatch.serialize(),HiddenSecrets.serialize()]),
  });
  const g=G,meta=META,baseline=serialize(),writes=[],listeners=new Set(),frames=new Set();
  let started=0,delivered=0;
  for(const k of ['setItem','removeItem','clear']){
    const original=Storage.prototype[k];
    Storage.prototype[k]=function(...args){writes.push(k+':'+args[0]);return original.apply(this,args);};
  }
  for(const [target,type] of [[window,'pagehide'],[document,'visibilitychange']]){
    for(const key of ['addEventListener','removeEventListener']){
      const fn=target[key];
      target[key]=function(k,f,...args){
        if(k===type)key.startsWith('add')?listeners.add(f):listeners.delete(f);
        return fn.call(this,k,f,...args);
      };
    }
  }
  const request=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame=function(f){
    if(f.name!=='frame')return request(f);
    const id=request(t=>{frames.delete(id);delivered++;f(t);});
    frames.add(id);return id;
  };
  window.cancelAnimationFrame=id=>{frames.delete(id);return cancel(id);};
  for(const b of document.querySelectorAll('#btnContinue,#btnStart,#phoneMenuStart,#btnTrials'))
    b.addEventListener('click',()=>started++);
  const button=document.getElementById('btnDrill');
  window.checkPractice=()=>{
    const now=serialize();
    return {
      sameGame:g===G,sameMeta:meta===META,
      changed:Object.keys(now).filter(k=>now[k]!==baseline[k]),
      writes:[...writes],started,listeners:listeners.size,frames:frames.size,delivered,
      dialogs:document.querySelectorAll('#lampDrill').length,
      focus:document.activeElement===button,slots:[0,1,2,3].map(i=>localStorage.getItem(SaveSystem.KEY(i)).length)
    };
  };
}
async function verify(browser,width,height,touch,route,large=false){
  const key=width+'x'+height+(large?'-large':''),proof={key,route,stages:[]},errors=[];
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:touch,hasTouch:touch,
    reducedMotion:large?'reduce':'no-preference',offline:true});
  page.setDefaultTimeout(10500);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&m.text().startsWith('[loop]'))errors.push(m.text());});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network: '+r.url());});
  const click=s=>page.locator(s)[touch?'tap':'click']();
  const shot=name=>page.screenshot({path:path.join(out,'table-'+key+'-'+name+'.png')});
  const text=s=>page.locator('#ld'+s).textContent();
  const tower=k=>click('[data-ld-tower="'+k+'"]');
  const slot=i=>click('[data-ld-slot="'+i+'"]');
  const scene=i=>click('[data-ld-round="'+i+'"]');
  const Enter=async s=>{await page.locator(s).focus();await page.keyboard.press('Enter');};
  async function checkpoint(stage,present=true,active=false) {
    const snap=await page.evaluate(()=>window.checkPractice());
    assert.equal(snap.sameGame,true,stage);
    assert.equal(snap.sameMeta,true,stage);
    assert.deepEqual(snap.changed,[],stage);
    assert.deepEqual(snap.writes,[],stage);
    assert.ok(snap.slots.every(s=>s>500),stage+' nonempty saves');
    assert.equal(snap.dialogs,Number(present),stage);
    assert.equal(snap.listeners,present?2:0,stage);
    assert.equal(snap.frames,active?1:0,stage);
    assert.equal(snap.started,0,stage+' did not enter campaign');
    if(!present&&stage!=='before')assert.ok(snap.focus,'returned to menu button');
    proof.stages.push({stage,...snap});
    return snap;
  }
  async function layout(label){
    const result=await page.evaluate(()=>{
      const d=document.getElementById('lampDrill');
      const misses=[];
      for(const b of d.querySelectorAll('button')){
        const r=b.getBoundingClientRect();if(!r.width)continue;
        const x=r.left+r.width/2,y=r.top+r.height/2;
        if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1||
          r.height<43.5||r.width<43.5||!b.contains(document.elementFromPoint(x,y)))misses.push(b.id||b.textContent);
      }
      return {x:d.scrollWidth-d.clientWidth,y:d.scrollHeight-d.clientHeight,misses};
    });
    assert.equal(result.x,0,key+' '+label+' no horizontal overflow');
    if(!large)assert.deepEqual(result,{x:0,y:0,misses:[]},key+' '+label);
  }
  async function tabs(count){
    for(const key of ['Tab','Shift+Tab'])for(let i=0;i<count;i++){
      await page.keyboard.press(key);
      assert.ok(await page.evaluate(()=>document.activeElement?.closest('#lampDrill')?.open),'focus inside drill: '+key);
    }
  }
  try {
    const file=touch?'shoudengren.html':'index.html';
    await page.goto(pathToFileURL(path.join(root,file)).href);
    await page.waitForSelector('#btnDrill');
    // Let the menu's one-time audio unlock run outside this independent test.
    await page.keyboard.press('Tab');
    await page.evaluate(prepare,large);
    await checkpoint('before',false);
    if(!touch)await Enter('#btnDrill');else await click('#btnDrill');
    await checkpoint('entry');await layout('plan');
    assert.ok(await page.isDisabled('#ldStart'));
    if(!touch){
      await tabs(18);
      await Enter('[data-ld-slot="0"]');
      assert.equal(await text('Funds'),'170');
      await Enter('[data-ld-slot="0"]');
    }
    // Budget and undo work without a run. A new round owns a separate layout.
    await tower('laser');await slot(0);await slot(4);
    assert.match(await text('Feedback'),/还差/);
    assert.equal(await text('Funds'),'50');
    await scene(1);assert.equal(await text('Funds'),'390');
    await scene(0);assert.equal(await text('Funds'),'50');
    await click('#ldClear');assert.equal(await text('Funds'),'240');
    await scene(2);
    const alt=route==='frost';
    if(alt)await tower('tesla');
    await slot(0);await slot(4);
    if(alt)await tower('frost');
    await slot(2);
    assert.equal(await text('Funds'),alt?'70':'250');
    await layout('placed');await checkpoint('planned');await shot('plan');
    if(!touch)await Enter('#ldStart');else await click('#ldStart');
    await checkpoint('wave',true,true);
    await click('#ldHold');await checkpoint('pause');await layout('paused');
    assert.ok(await page.isDisabled('#ldBoost'));
    const frozen=await text('Time');
    if(!touch)await tabs(7);
    await page.waitForTimeout(120);assert.equal(await text('Time'),frozen);
    await click('#ldSpeed');await click('#ldSpeed');
    assert.equal(await text('Speed'),'3×');
    await click('#ldHold');
    if(route!=='layout'){
      const waitReport=async()=>{
        await page.waitForSelector('#ldResult',{state:'visible',timeout:26000});
        await layout('report');
        return {grade:await text('Grade'),summary:await text('Summary'),damage:await text('Compare'),hint:await text('Advice')};
      };
      await page.waitForFunction(()=>+document.querySelector('#ldTime').textContent<=25);
      await shot('wave');
      proof.first=await waitReport();
      assert.match(proof.first.damage,alt?/^门损 164 /:/^门损 1187 /);
      assert.match(proof.first.summary,alt?/^13\/13/:/^7\/13/);
      await checkpoint('first');await shot('first');
      await click('#ldRewind');await checkpoint('rewound');await layout('rewound');
      assert.ok(await page.isVisible('#ldHeld'));
      const frozenTime=await text('Time');
      await page.waitForTimeout(130);assert.equal(await text('Time'),frozenTime);
      assert.match(await text('Echo'),/上回此刻/);
      assert.ok(await page.isEnabled('#ldFreeze')&&await page.isEnabled('#ldBoost'));
      proof.rewind=await text('Held');
      await shot('rewind');
      await click(alt?'#ldFreeze':'#ldBoost');await checkpoint('new decision',true,true);
      assert.ok(await page.isDisabled('#ldFreeze')&&await page.isDisabled('#ldBoost'));
      assert.ok(!await page.isVisible('#ldHeld'));
      await shot('changed');
      proof.second=await waitReport();
      assert.match(proof.second.damage,alt?/^门损 0 · 比上回少损 164/:/^门损 530 · 这次守住了/);
      assert.match(proof.second.summary,/^13\/13/);
      await checkpoint('second');await shot('second');
      await click('#ldRetry');await checkpoint('retry',true,true);
      assert.match(await text('Echo'),/上回此刻/);
      await click('#ldEdit');await checkpoint('edit');
      assert.equal(await text('Funds'),alt?'70':'250');
      await click('#ldStart');
    }
    if(touch)await click('#ldClose');else await page.keyboard.press('Escape');
    const closed=await checkpoint('exit',false);
    await page.waitForTimeout(140);
    assert.equal((await checkpoint('idle',false)).delivered,closed.delivered);
    await click('#btnDrill');await checkpoint('reopen');
    assert.equal(await text('Funds'),'240');assert.ok(await page.isDisabled('#ldStart'));
    await scene(2); assert.equal(await text('Funds'),'460');
    await slot(2);await click('#ldStart');
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await checkpoint('background-pause');
    assert.ok(await page.isVisible('#ldHeld'));
    await click('#ldHold');
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    await checkpoint('pagehide',false);
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'table-'+key+'.json'),JSON.stringify(proof,null,2));
    console.log(key,route,'offline · '+proof.stages.length+' checkpoints',proof.first||'',proof.rewind||'',proof.second||'');
  } catch(e) {
    await shot('failure').catch(()=>{});console.error(key,errors);throw e;
  } finally {await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try {
    console.log('Chromium',browser.version());
    const sizes=[[1440,900,false,'boost'],[390,844,true,'frost'],[844,390,true,'layout'],
      [568,320,true,'frost'],[320,568,true,'boost'],[390,844,true,'layout',true]];
    for(const config of sizes)if(process.argv.length<=2||process.argv.slice(2).includes(String(config[0])))
      await verify(browser,...config);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
