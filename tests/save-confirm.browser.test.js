// Run node build.js first. Two pages share a disposable Chromium origin.
// Local slot hashes (including the index) check non-writes; removeItem auditing
// also catches even an attempted partial wipe before the last slot was checked.
require('./browser-env');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const hash=s=>s===null?null:createHash('sha256').update(s).digest('hex');
const del=i=>'[data-del="'+i+'"]',save=i=>'[data-save="'+i+'"]',wipe='#svWipe';
const read=async page=>(await page.evaluate(()=>[0,1,2,3].map(i=>localStorage.getItem(SaveSystem.KEY(i)))
  .concat(localStorage.getItem(SaveSystem.IDX)))).map(hash);
async function verify(browser,phone){
  const ctx=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1440,height:900},hasTouch:phone,isMobile:phone});
  const errors=[],url=pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href;
  ctx.setDefaultTimeout(9500);ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  const a=await ctx.newPage(),b=await ctx.newPage();
  const tap=(s,page=a)=>phone?page.locator(s).tap():page.locator(s).click();
  const open=async(page=a)=>{
    if(phone){await tap('#phoneMore',page);await tap('[data-panel="savePanel"]',page);}else await page.keyboard.press('k');
    await page.locator('#savePanel').waitFor({state:'visible'});
  };
  const audit=async()=>a.evaluate(()=>window.removals.splice(0));
  const preserved=async(before,reason)=>{
    assert.deepEqual(await read(a),before,reason);
    assert.deepEqual(await audit(),[],reason+': no calls to removeItem');
  };
  const message=async text=>a.waitForFunction(text=>{
    const t=$('svToast'),r=t.getBoundingClientRect();
    return t.textContent.includes(text)&&Number(getComputedStyle(t).opacity)>.95&&
      r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth;
  },text);
  try{
    await a.goto(url);await tap('[data-experience="combat"]');await tap(phone?'#phoneMenuStart':'#btnStart');await tap('#tutorialSkip');
    await a.waitForFunction(()=>!paused&&G.wave===0);await tap(phone?'#phonePause':'#btnPause');await open();
    for(let i=0;i<=3;i++)await tap(save(i));
    const original=await read(a);assert.ok(original.slice(0,4).every(Boolean));
    await a.evaluate(()=>{
      window.removals=[];
      const remove=Storage.prototype.removeItem;
      Storage.prototype.removeItem=function(key){
        const slot=[0,1,2,3].find(s=>key===SaveSystem.KEY(s));
        if(slot!==undefined){removals.push(slot);if(window.refuseRemoval)return;}
        return remove.call(this,key);
      };
    });
    await b.goto(url);assert.deepEqual(await read(b),original);
    await tap('#btnSaveMgr',b);await tap('[data-load="1"]',b);
    await b.waitForFunction(()=>!paused&&G.wave===0);await tap(phone?'#phonePause':'#btnPause',b);await open(b);
    await tap(wipe);await tap('#saveClose');await open();await tap(wipe);
    await preserved(original,'close and reopen cannot finish wipe');
    await message('确认清空');
    for(const s of [del(2),del(1),del(2),save(2),del(2),wipe])await tap(s);
    await preserved(original,'switching slot or action cancels all previous choices');
    await a.evaluate(()=>{
      window.staleWipe=$('svWipe').onclick;
      window.staleDelete=document.querySelector('[data-del="2"]').onclick;
      renderSavePanel();
    });
    await tap(wipe);await a.evaluate(()=>{staleWipe();staleDelete();});
    await preserved(original,'old bindings cannot confirm a new view');
    await message('确认已超时');await tap(wipe);
    await preserved(original,'a new click after timeout is the first click');
    // A real second page replaces a save between the two clicks. Delete and
    // wipe must each cancel, and the new slots must remain usable afterwards.
    for(const s of [del(3),wipe]){
      if(s===del(3))await tap(s);
      else{await tap('#saveClose');await open();await tap(s);}
      const before=await read(a);
      await tap(save(3),b);await tap(save(3),b);
      const changed=await read(a);
      assert.notEqual(before[3],changed[3]);
      await message('其他页面已更改');
      await tap(s);await message('槽位已变化');
      await preserved(changed,'never apply an old confirmation to a changed save');
    }
    await tap(wipe);
    // Bypass the storage event in this document. This changes only bytes, not
    // the JSON value, version, name, wave, timestamp or any displayed summary.
    await a.evaluate(()=>localStorage.setItem(SaveSystem.KEY(3),SaveSystem._slotRaw(3)+' '));
    const byteOnly=await read(a);
    await tap(wipe);await message('槽位已变化');
    await preserved(byteOnly,'last-slot byte change cancels the entire wipe');
    await tap(wipe);
    await a.evaluate(()=>{
      window.oldRaw=SaveSystem._slotRaw;
      SaveSystem._slotRaw=function(s){return s===2?undefined:oldRaw.call(this,s);};
    });
    await tap(wipe);await message('槽位已变化');
    await preserved(byteOnly,'unknown slot blocks wipe');
    await a.evaluate(()=>{SaveSystem._slotRaw=oldRaw;renderSavePanel();window.refuseRemoval=true;});
    await tap(del(1));await tap(del(1));await message('删除未完成');
    assert.deepEqual(await audit(),[1]);assert.deepEqual(await read(a),byteOnly);
    await a.evaluate(()=>{window.refuseRemoval=false;});
    await tap(del(1));await preserved(byteOnly,'confirmation does not survive failed writes');
    await tap(del(1));assert.deepEqual(await audit(),[1]);
    const remaining=byteOnly.slice();remaining[1]=null;
    assert.deepEqual(await read(a),remaining);
    await tap(wipe);
    await a.evaluate(()=>localStorage.setItem(SaveSystem.KEY(1),''));
    const filled=await read(a);
    await tap(wipe);await preserved(filled,'previously empty slot has become occupied');
    await tap(del(1));await preserved(filled,'even a damaged record requires confirmation');
    await tap(del(1));assert.deepEqual(await audit(),[1]);
    assert.deepEqual(await read(a),remaining,'explicit deletion of unreadable data is still possible');
    await tap(save(1));const full=await read(a);assert.ok(full.slice(0,4).every(Boolean));
    await tap(wipe);await preserved(full,'fresh wipe still requires two clicks');
    await tap(wipe);await message('已清空全部槽位');
    assert.deepEqual(await audit(),[0,1,2,3]);
    assert.deepEqual(await read(a),[null,null,null,null,full[4]]);
    assert.deepEqual(errors,[]);
    console.log((phone?'Phone':'Desktop')+': stale views, expiry, switch, two pages, raw/blocked/empty slots, failed writes, explicit delete/wipe passed');
  }finally{await ctx.close();}
}
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{for(const phone of [false,true])await verify(browser,phone);}finally{await browser.close();}
})().catch(e=>{process.exitCode=1;console.error(e);});
