// node build.js && node tests/save-import.browser.test.js
// Local files under a disposable loopback origin. No production or player data.
require('./browser-env');
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const origin='http://127.0.0.1:38125/';
const raw=wave=>JSON.stringify({v:7,name:'存档'+wave,run:{wave,diffKey:'normal',mode:'limited'}});
const file=wave=>({name:'slot.json',mimeType:'application/json',buffer:Buffer.from(raw(wave))});
const read=page=>page.evaluate(()=>[0,1,2,3].map(i=>localStorage.getItem(SaveSystem.KEY(i))).concat(localStorage.getItem(SaveSystem.IDX)));
const seed=(page,values)=>page.evaluate(values=>{
  values.forEach((v,i)=>v===null ? localStorage.removeItem(SaveSystem.KEY(i)) : localStorage.setItem(SaveSystem.KEY(i),v));
  localStorage.setItem(SaveSystem.IDX,'preserve-slot-order');
  renderSavePanel();
},values);
async function shown(page,text) {
  await page.waitForFunction(text=>{
    const el=$('svToast');
    return el.textContent.includes(text) && Number(getComputedStyle(el).opacity)>.97;
  },text);
  const visible=await page.evaluate(()=>{
    const el=$('svToast'), b=el.getBoundingClientRect();
    const passThrough=getComputedStyle(el).pointerEvents==='none';
    const old=el.style.pointerEvents;
    el.style.pointerEvents='auto';
    const onTop=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===el;
    el.style.pointerEvents=old;
    return onTop&&passThrough&&b.height>=27&&b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight&&el.getAttribute('role')==='status';
  });
  assert.ok(visible,'visible, announced and non-blocking feedback: '+text);
}
async function run(browser,phone){
  const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1440,height:900},isMobile:phone,hasTouch:phone});
  const errors=[];
  context.on('page',page=>{page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));});
  await context.route('**/*',r=>{
    const url=r.request().url();
    if([origin+'index.html',origin+'shoudengren.html'].includes(url))return r.fulfill({path:path.join(root,url.slice(origin.length)),contentType:'text/html; charset=utf-8'});
    return r.abort();
  });
  const tap=(page,selector)=>phone?page.locator(selector).tap():page.locator(selector).click();
  const open=async name=>{
    const p=await context.newPage();await p.goto(origin+name);await tap(p,'#btnSaveMgr');
    await p.locator('#savePanel').waitFor({state:'visible'});return p;
  };
  try{
    const a=await open('index.html');
    await seed(a,[raw(1),raw(2),raw(3),raw(4)]);
    const before=await read(a);
    let pickers=0;
    a.on('filechooser',()=>{pickers++;});
    await tap(a,'#svImport');await shown(a,'先导出备份');
    assert.equal(pickers,0,'do not open a picker when all manual slots are full');
    assert.deepEqual(await read(a),before);
    await seed(a,[raw(1),'','{',JSON.stringify({v:99,run:{wave:20}})]);
    const damaged=await read(a);
    await tap(a,'#svImport');await shown(a,'先导出备份');
    assert.equal(await a.locator('#saveSlots').getByText('存档数据无法识别').count(),2);
    assert.equal(await a.locator('#saveSlots [data-load="3"]').isDisabled(),true);
    assert.deepEqual(await read(a),damaged);
    await seed(a,[raw(1),'',null,raw(4)]);
    const input=a.waitForEvent('filechooser');await tap(a,'#svImport');
    await (await input).setFiles(file(27));await shown(a,'已导入到槽 2');
    let state=await read(a);
    assert.equal(state[0],raw(1));assert.equal(state[1],'');assert.equal(JSON.parse(state[2]).run.wave,27);
    assert.equal(state[3],raw(4));assert.equal(state[4],'preserve-slot-order');
    // Pause a *real* FileReader callback, then fill the last slot in another tab.
    const b=await open('shoudengren.html');
    await seed(a,[raw(1),raw(2),raw(3),null]);
    await a.evaluate(()=>{
      const Native=FileReader;
      window.FileReader=class extends Native {
        readAsText(file) {
          const done=this.onload;
          this.onload=e=>{window.resumeRead=()=>done.call(this,e);};
          super.readAsText(file);
        }
      };
      window.restoreReader=()=>{window.FileReader=Native;};
    });
    await a.locator('#svFile').setInputFiles(file(28));
    await a.waitForFunction(()=>typeof window.resumeRead==='function');
    await seed(b,[raw(1),raw(2),raw(3),raw(9)]);
    const concurrent=await read(b);
    await a.evaluate(()=>{restoreReader();return resumeRead();});
    await shown(a,'手动槽已满');
    assert.deepEqual(await read(a),concurrent);
    // Concurrent auto-imports must choose two different empty slots.
    await seed(a,[raw(1),raw(2),null,null]);
    assert.ok(await a.evaluate(()=>!!navigator.locks));
    await Promise.all([a.locator('#svFile').setInputFiles(file(30)),b.locator('#svFile').setInputFiles(file(31))]);
    await Promise.all([shown(a,'第 30 波'),shown(b,'第 31 波')]);
    state=await read(a);
    assert.deepEqual(await read(b),state);
    assert.deepEqual(state.slice(2,4).map(v=>JSON.parse(v).run.wave).sort(),[30,31]);
    assert.deepEqual([state[0],state[1],state[4]],[raw(1),raw(2),'preserve-slot-order']);
    // Explicitly exercise the older-browser branch without Web Locks.
    await seed(a,[raw(1),'',null,raw(4)]);
    await a.evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));
    await a.locator('#svFile').setInputFiles(file(33));await shown(a,'第 33 波');
    state=await read(a);
    assert.deepEqual([state[0],state[1],state[3],state[4]],[raw(1),'',raw(4),'preserve-slot-order']);
    assert.equal(JSON.parse(state[2]).run.wave,33);
    await a.locator('#svFile').setInputFiles(file(34));await shown(a,'手动槽已满');
    assert.deepEqual(await read(a),state);
    assert.deepEqual(errors,[]);
    console.log((phone?'touch':'desktop')+' save import passed: full / damaged / future / free / late write / two tabs / no locks');
  }finally{await context.close();}
}
(async()=>{const browser=await chromium.launch();try{
  for(const phone of [false,true])await run(browser,phone);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
