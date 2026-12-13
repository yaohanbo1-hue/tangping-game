require('./browser-env');
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const entry=pathToFileURL(path.join(__dirname,'..','index.html')).href;
(async()=>{const browser=await chromium.launch();try{
 for(const phone of [false,true]){
  const ctx=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1440,height:900},isMobile:phone,hasTouch:phone,offline:true});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{if(!localStorage.getItem('tangping_meta'))localStorage.setItem('tangping_meta','{"gold":2000}');});
  const hit=sel=>phone?p.locator(sel).tap():p.locator(sel).click();
  const more=id=>phone?hit('#phoneMore').then(()=>hit('[data-panel="'+id+'"]')):hit(id==='techPanel'?'#btnTech':'#btnRune');
  await p.goto(entry);
  await hit('#btnNPC');
  const residentsInfo=await p.locator('#npcPanel .dream-panel-sub').textContent();
  assert.match(residentsInfo,/艾拉在第 11 波自动驻守，与剧情回答无关/);
  assert.match(residentsInfo,/其余居民仅展示能力档案，旧档的驻守状态保留/);
  assert.equal(await p.locator('#npcPanel .npc-recruit-btn').count(),0);
  await hit('#npcClose');
  await hit('[data-d="admin"]');await hit('[data-experience="combat"]');await hit(phone?'#phoneMenuStart':'#btnStart');await hit('#tutorialSkip');
  await more('techPanel');const btn=p.locator('#techList [data-k="economy"] .tbtn');
  assert.equal(await p.locator('#techSouls').textContent(),'∞');
  assert.equal(await btn.textContent(),'免费');assert.ok(await btn.isEnabled());
  await hit('#techList [data-k="economy"] .tbtn');
  assert.deepEqual(await p.evaluate(()=>[G.tech.economy,G.souls,G.waveSpentSouls]),[1,0,0]);
  await hit('#techClose');
  await p.evaluate(()=>{tryBuild('miner',0,0);G.runeBag.push(
   {id:'fixture-alpha',name:'测试甲',q:'common',lv:0,affixes:[{k:'dmg',v:10}]},
   {id:'fixture-beta',name:'测试乙',q:'rare',lv:0,affixes:[{k:'rate',v:15}]});
   if(!TouchControls.active())selected=G.buildings[0];
  });
  await more('runePanel');if(phone)await p.locator('#runePhoneBuilding').selectOption('0');
  await hit('[data-socket="fixture-beta"]');
  assert.deepEqual(await p.evaluate(()=>[G.buildings[0].runes[0]?.id,G.runeBag.map(r=>r.id)]),['fixture-beta',['fixture-alpha']]);
  assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('data-sus')),'0');
  await hit('[data-sus="0"]');
  assert.deepEqual(await p.evaluate(()=>[G.buildings[0].runes[0],G.runeBag.map(r=>r.id)]),[null,['fixture-alpha','fixture-beta']]);
  await hit('#runeClose');
  if(phone && await p.locator('#dDismiss').isVisible())await hit('#dDismiss');
  assert.equal(await p.evaluate(()=>G.wave),0);
  await p.keyboard.press('s');
  const zero=await p.evaluate(()=>({save:SaveSystem.read(0)?.run?.state,focus:document.activeElement.id,overlay:document.getElementById('overlay').style.display,phase:G.state}));
  assert.equal(zero.save,'build',JSON.stringify(zero));
  await p.reload();await hit(phone?'#phoneMenuContinue':'#btnContinue');
  assert.equal(await p.evaluate(()=>G.wave),0);
  assert.ok(await p.locator('#adGo').isVisible());
  await hit('#adGo');
  await p.waitForFunction(()=>G.wave===1&&G.admin);
  await p.keyboard.press('s');
  await p.reload();await hit(phone?'#phoneMenuContinue':'#btnContinue');
  assert.equal(await p.evaluate(()=>G.admin),true);
  assert.ok(await p.locator('#adGo').isVisible());assert.ok(await p.locator('#adExit').isVisible());
  assert.deepEqual(errors,[]);
  await ctx.close();console.log(phone?'Touch controls passed':'Desktop controls passed');
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
