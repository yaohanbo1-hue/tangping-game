// Chromium, disposable storage, actual game entry. The only play fixture is
// an existing late-game budget and wave; purchasing and selection use clicks.
require('./browser-env');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
async function verify(browser,phone){
  const p=await browser.newPage({offline:true,isMobile:phone,hasTouch:phone,
    viewport:phone?{width:390,height:844}:{width:1440,height:900}});
  p.setDefaultTimeout(6500);const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  const tap=s=>phone?p.locator(s).tap():p.locator(s).click();
  const pause=()=>tap(phone?'#phonePause':'#btnPause');
  const cell=async()=>{
    if(phone)return tap('[data-room-cell][data-col="0"][data-row="0"]');
    const xy=await p.evaluate(()=>{const b=cv.getBoundingClientRect(),c=cellCenter(0,0);return[b.x+c.x*b.width/W,b.y+c.y*b.height/H];});
    await p.mouse.click(...xy);
  };
  try{
    await p.goto(pathToFileURL(path.resolve(__dirname,'..',phone?'shoudengren.html':'index.html')).href);
    await tap('[data-experience="combat"]');await tap(phone?'#phoneMenuStart':'#btnStart');await tap('#tutorialSkip');
    await pause();await p.waitForFunction(()=>paused);
    await p.evaluate(()=>{G.wave=55;G.souls=1000;G.gold=1000;hudT=0;updateHUD(.1);});
    if(phone)await tap('#phoneBuild');
    await tap(phone?'[data-build="turret"]':'#buildBar [data-k="turret"]');await cell();
    await p.waitForFunction(()=>G.buildings.length===1);
    if(phone)await tap('#phoneMore');
    await tap(phone?'[data-panel="techPanel"]':'#btnTech');
    const skill=k=>'#techList [data-k="'+k+'"] .tbtn';
    assert.ok(await p.locator(skill('fortify')).isDisabled());
    for(let i=0;i<4;i++)await tap(skill('structure'));
    await tap(skill('fortify'));await tap('#techClose');
    assert.deepEqual(await p.evaluate(()=>[G.tech.structure,G.tech.fortify,G.souls]),[4,1,970]);
    await pause();await p.waitForFunction(()=>!paused&&G.buildings[0].shield>.1,null,{timeout:3000});
    await pause();await cell();
    await p.locator('#dHpLine').waitFor();
    const state=await p.evaluate(()=>{const b=G.buildings[0];return {max:b.maxHp,cap:b.shieldMax,shield:b.shield,readout:$('dHpLine').textContent};});
    assert.ok(Math.abs(state.cap-9.768)<1e-7&&state.shield<=state.cap);
    assert.match(state.readout,/护盾 \d+\/10/);
    assert.deepEqual(errors,[]);
    console.log(phone?'touch':'desktop',JSON.stringify(state));
  }finally{await p.close();}
}
(async()=>{const b=await chromium.launch();try{await verify(b,false);await verify(b,true);}finally{await b.close();}})()
  .catch(e=>{console.error(e);process.exitCode=1;});
