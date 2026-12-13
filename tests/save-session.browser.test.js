// Build first (node build.js). Use only the local game and disposable Chromium
// contexts. A real first-wave mine and a legitimate wave-zero preparation save
// are created with clicks (no grants, fake waves or imported player data).
require('./browser-env');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const digest=values=>values.map(s=>s===null?null:createHash('sha256').update(s).digest('hex'));
const save=s=>'[data-save="'+s+'"]';
const load=s=>'[data-load="'+s+'"]';
async function run(browser,phone) {
  const label=phone?'phone':'desktop';
  const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone,acceptDownloads:true});
  const errors=[];
  p.setDefaultTimeout(9000);
  p.on('pageerror',e=>errors.push(e.message));
  const tap=s=>phone?p.locator(s).tap():p.locator(s).click();
  const read=()=>p.evaluate(()=>[0,1,2,3].map(i=>localStorage.getItem(SaveSystem.KEY(i))).concat(localStorage.getItem(SaveSystem.IDX)));
  const unchanged=async (original,msg)=>assert.deepEqual(digest(await read()),digest(original),label+': '+msg);
  const changedOnly=async(original,slot,msg)=>{
    const after=await read();
    assert.deepEqual(after.flatMap((v,i)=>v===original[i]?[]:[i]),[slot],label+': '+msg);
    return after;
  };
  const open=async()=>{
    if(phone){await tap('#phoneMore');await tap('[data-panel="savePanel"]');}
    else await p.keyboard.press('k');
    await p.locator('#savePanel').waitFor({state:'visible'});
  };
  const close=async()=>{await tap('#saveClose');await p.locator('#savePanel').waitFor({state:'hidden'});};
  const pause=async()=>{await tap(phone?'#phonePause':'#btnPause');await p.waitForFunction(()=>paused);};
  const arm=async(slot,original)=>{
    await tap(save(slot));
    await unchanged(original,'first click must not write slot '+slot);
    assert.equal(await p.locator(save(slot)).textContent(),'确认覆盖');
    assert.match(await p.locator('#svToast').textContent(),new RegExp('槽 '+slot+'\\b'));
  };
  try {
    await p.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await tap('[data-experience="combat"]');
    await tap(phone?'#phoneMenuStart':'#btnStart');await tap('#tutorialSkip');
    await p.waitForFunction(()=>!paused&&G.experience==='combat'&&G.wave===0);
    await pause();await open();
    const blank=await read();
    await tap(save(2));
    const prep=await changedOnly(blank,2,'active wave zero can use an empty slot');
    assert.equal(JSON.parse(prep[2]).run.wave,0);
    await close();
    if(phone)await tap('#phoneMore');
    await tap(phone?'[data-native="skip"]':'#btnSkip');
    await p.waitForFunction(()=>G.state==='wave'&&G.wave===1);
    if(phone) {
      await tap('#phoneBuild');await tap('[data-build="miner"]');
      await tap('[data-room-cell][data-col="0"][data-row="0"]');
    } else {
      await tap('#buildBar [data-k="miner"]');
      const point=await p.evaluate(()=>{
        const b=cv.getBoundingClientRect(),v=cellCenter(0,0);
        return [b.left+v.x*b.width/W,b.top+v.y*b.height/H];
      });
      await p.mouse.click(...point);
    }
    await p.waitForFunction(()=>G.buildings.some(b=>b.type==='miner'));
    await open();await tap(save(1));
    const mine=await changedOnly(prep,1,'save the actual mine');
    const checkMine=s=>{
      const d=JSON.parse(s);
      assert.deepEqual([d.run.wave,d.run.experience,d.buildings[0]?.t],[1,'combat','miner']);
    };
    checkMine(mine[1]);await close();
    await p.keyboard.press('s');
    const before=await changedOnly(mine,0,'quick save still works');
    checkMine(before[0]);
    await p.reload();await tap('#btnSaveMgr');
    await unchanged(before,'reload and open the manager');
    const disabled=await p.locator(save(1)).isDisabled();
    if(!disabled)await tap(save(1)); // The unfixed build really overwrites the mine.
    const old=JSON.parse((await read())[1]);
    console.log(label,'home',JSON.stringify({disabled,wave:old.run.wave,experience:old.run.experience,buildings:old.buildings.length}));
    await unchanged(before,'the main menu cannot overwrite a real game');
    assert.equal(disabled,true);
    assert.equal(await p.locator(save(3)).isDisabled(),true);
    await p.locator(save(1)).evaluate(b=>b.onclick()); // synthetic stale callback
    await p.locator(save(3)).evaluate(b=>b.onclick());
    await unchanged(before,'menu callbacks cannot write even when invoked directly');
    const exporting=p.waitForEvent('download');await tap('[data-export="1"]');
    const bytes=await readFile(await (await exporting).path());
    checkMine(JSON.stringify(JSON.parse(bytes).data));
    await unchanged(before,'export is read only');
    const importing=p.waitForEvent('filechooser');await tap('#svImport');
    await (await importing).setFiles({name:'copy.json',mimeType:'application/json',buffer:bytes});
    await p.locator(load(3)).waitFor({state:'visible'});
    const full=await changedOnly(before,3,'import into empty manual slot from menu');
    checkMine(full[3]);
    await tap(load(1));await p.waitForFunction(()=>G.resumeWave&&!paused);
    await pause();await open();
    await arm(2,full);await close();await open();
    await arm(2,full);await arm(1,full);await arm(2,full);
    await tap(load(3));await tap(load(3));
    await p.waitForFunction(()=>G.resumeWave&&!paused);
    await pause();await open();await arm(2,full);
    await p.waitForFunction(()=>document.querySelector('[data-save="2"]').textContent==='覆盖');
    await arm(2,full);await tap(save(2));
    const replaced=await changedOnly(full,2,'second click changes only the selected slot');
    checkMine(replaced[2]);
    await arm(1,replaced);
    // Simulate a different tab changing exactly the armed slot.
    await p.evaluate(value=>localStorage.setItem(SaveSystem.KEY(1),value),prep[2]);
    const concurrent=await read();
    await tap(save(1));
    await unchanged(concurrent,'a changed slot requires fresh inspection');
    await close();
    await p.reload();await tap(phone?'#phoneMenuContinue':'#btnContinue');
    await p.waitForFunction(()=>G.resumeWave&&!paused);
    await pause();await open();await arm(1,concurrent);
    await tap(save(1));checkMine((await changedOnly(concurrent,1,'continue restores active session'))[1]);
    const afterContinue=await read();
    await arm(2,afterContinue);
    await p.evaluate(()=>{
      window.staleSave=document.querySelector('[data-save="2"]').onclick;
      showMenu();
      window.staleSave();
    });
    await tap('#btnSaveMgr');
    await unchanged(afterContinue,'exit cancels confirmation, even with a stale callback');
    assert.equal(await p.locator(save(2)).isDisabled(),true);
    await close();await tap('[data-experience="combat"]');await tap(phone?'#phoneMenuStart':'#btnStart');await tap('#tutorialSkip');
    await p.waitForFunction(()=>!paused&&G.wave===0);
    await pause();await open();
    const fresh=await read(); // Starting a new run normally clears only the auto slot.
    assert.equal(fresh[0],null);
    assert.deepEqual(digest(fresh.slice(1)),digest(afterContinue.slice(1)));
    await arm(2,fresh);
    await p.evaluate(()=>window.staleSave());
    await unchanged(fresh,'after restart, an old confirmation cannot write the new run');
    // Negative controls: exercise each independent guard with the same rendered buttons.
    await p.evaluate(()=>{
      $('overlay').style.display='flex';document.querySelector('[data-save="2"]').onclick();
      $('overlay').style.display='none';
    });
    await unchanged(fresh,'overlay covers an otherwise active run');
    await arm(2,fresh);
    await p.evaluate(()=>{
      G.admin=G.over=true;document.querySelector('[data-save="2"]').onclick();G.admin=G.over=false;
    });
    await unchanged(fresh,'finished admin cannot write');
    await arm(2,fresh);
    await p.evaluate(()=>{
      newGame(); // creates unrelated background state, bypassing the menu transition
      document.querySelector('[data-save="2"]').onclick();
    });
    await unchanged(fresh,'only the actual active run may write, even with the overlay hidden');
    assert.deepEqual(errors,[]);
    console.log(label,'passed: menu, wave zero, export/import/load, expiry, switch, stale content, continue, explicit overwrite, exit, restart, overlay, finished admin, unrelated run');
  } finally {await p.close();}
}
(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    for(const phone of [false,true]) {
      try {await run(browser,phone);}catch(e){process.exitCode=1;console.error(e);}
    }
  } finally {await browser.close();}
})().catch(e=>{process.exitCode=1;console.error(e);});
