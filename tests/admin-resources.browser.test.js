// Build first. Disposable, offline user flows. Seed only the exact menu fee
// and a single bag rune; no changes to the run's money or draw outcomes.
require('./browser-env');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
async function verify(browser,phone){
  const p=await browser.newPage({offline:true,isMobile:phone,hasTouch:phone,
    viewport:phone?{width:390,height:844}:{width:1440,height:900}});
  p.setDefaultTimeout(7000);
  const errors=[],label=phone?'touch':'desktop';
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&m.text().includes('[loop]'))errors.push(m.text());});
  const tap=s=>phone?p.locator(s).tap():p.locator(s).click();
  const start=async d=>{
    await tap('[data-d="'+d+'"]');await tap('[data-experience="combat"]');
    await tap(phone?'#phoneMenuStart':'#btnStart');await tap('#tutorialSkip');await tap(phone?'#phonePause':'#btnPause');
    await p.waitForFunction(admin=>paused&&G.admin===admin&&($('hudGold').textContent==='∞')===admin,d==='admin');
  };
  const money=()=>p.evaluate(()=>[G.gold,G.power,G.souls,G.waveSpentGold,G.waveSpentSouls]);
  const buttons=()=>p.evaluate(()=>['btnDraw1','btnDraw10','btnDrawS'].map(id=>{
    const b=$(id);return [b.querySelector('span').textContent,b.disabled];
  }));
  const lottery=async()=>{
    if(phone)await tap('#phoneMore');
    await tap(phone?'[data-panel="lotPanel"]':'#btnLot');
  };
  const card=phone?'[data-build="miner"]':'#buildBar [data-k="miner"]';
  const price=async()=>{
    if(phone)await tap('#phoneBuild');
    return p.locator(card+(phone?' >span':' .pr .g')).textContent();
  };
  const cell=async()=>{
    if(phone)return tap('[data-room-cell][data-col="0"][data-row="0"]');
    const xy=await p.evaluate(()=>{const b=cv.getBoundingClientRect(),c=cellCenter(0,0);return [b.x+c.x*b.width/W,b.y+c.y*b.height/H];});
    await p.mouse.click(...xy);
  };
  try{
    await p.addInitScript(()=>{if(!localStorage.getItem('tangping_meta'))localStorage.setItem('tangping_meta','{"gold":2000}');});
    await p.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await start('admin');
    assert.deepEqual(await p.evaluate(()=>[META.gold,META.runs,META.inv]),[0,0,{}],'paid admission is unchanged');
    const before=await money();
    assert.ok(before[0]<60&&before[2]===0);
    await lottery();const draws=await buttons(),balances=await p.evaluate(()=>[$('lotGold').textContent,$('lotSoul').textContent]);
    await tap('#lotClose');
    const buildPrice=await price();
    const grayed=await p.locator('#buildBar [data-k="miner"]').evaluate(b=>b.classList.contains('no'));
    await tap(card);await cell();await p.waitForFunction(()=>G.buildings.length===1);
    const after=await money();await cell();await p.locator('#dUp').waitFor();
    const upgrade=await p.locator('#dUp').textContent(),sell=await p.locator('#dSell').textContent();
    await tap('#dUp');await p.waitForFunction(()=>G.buildings[0].level===2);
    await p.evaluate(()=>G.runeBag.push({id:'fixture',q:'common',name:'测试',lv:0,affixes:[{k:'dmg',v:10}]}));
    await tap(phone?'#dRune':'#btnRune');
    const runePrice=await p.locator('[data-up="fixture"]').textContent();
    await tap('[data-up="fixture"]');await tap('[data-socket="fixture"]');
    const socketPrice=await p.locator('[data-su="0"]').textContent();
    await tap('[data-su="0"]');await tap('#runeClose');
    const level=await p.evaluate(()=>G.buildings[0].runes[0].lv);
    await tap('#dSell');await p.waitForFunction(()=>!G.buildings.length);
    const sold=await money();
    console.log(label,JSON.stringify({before,after,sold,buildPrice,grayed,upgrade,sell,runePrice,socketPrice,level,balances,draws}));
    assert.deepEqual(before,after);assert.deepEqual(before,sold);
    assert.equal(grayed,false);assert.equal(buildPrice,'免费');assert.equal(sell,'拆除');
    for(const s of [upgrade,runePrice,socketPrice])assert.match(s,/免费/);
    assert.equal(level,2);assert.deepEqual(balances,['∞','∞']);
    assert.deepEqual(draws,Array(3).fill(['免费',false]));
    await lottery();
    for(const id of ['btnDrawS','btnDraw1','btnDraw10'])await tap('#'+id);
    assert.deepEqual(await p.evaluate(()=>[G.lot.n,$('lotCount').textContent,G.lastDraw.length,META.gold,META.inv]),[12,'12',10,0,{}]);
    await tap('#lotClose');await tap('#adExit');await p.waitForFunction(()=>!startRun._busy);
    await start('normal');
    assert.deepEqual(await p.evaluate(()=>[META.gold,META.runs,G.admin,G.buildings.length,G.runeBag.length]),[0,1,false,0,0]);
    assert.equal(await price(),phone?'60 金币':'60💰');
    if(phone){assert.ok(await p.locator(card).isDisabled());await tap('#phoneSheetClose');}
    else{await tap(card);await cell();assert.equal(await p.evaluate(()=>G.buildings.length),0);}
    await lottery();
    const normal=await buttons();
    assert.deepEqual(normal,[['220💰',true],['1980💰',true],['30🔮',true]]);
    assert.deepEqual(errors,[]);
    console.log(label,'paid entry, 12 free rolls, return to normal costs and no page errors',JSON.stringify(normal));
  }finally{await p.close();}
}
(async()=>{const b=await chromium.launch();try{
  let failed=false;
  for(const phone of [false,true])try{await verify(b,phone);}catch(e){failed=true;console.error(e);}
  if(failed)process.exitCode=1;
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
