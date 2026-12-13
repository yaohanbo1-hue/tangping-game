// SPDX-License-Identifier: Apache-2.0
// One short defense, identical approach on each retry. Only the authored
// schedules differ from a run; the towers, reactions and doors are the real
// functions compiled into the private scope below. No published progression.
const LanternDrill = (() => {
  const lanes = ['上路', '中路', '下路'];
  const towers = ['turret', 'frost', 'tesla', 'laser'];
  const names = ['速射', '冰霜', '电磁', '激光'];
  const skills = ['freeze', 'overclock'];
  const rounds = [
    { title:'长廊疾雨', subtitle:'先学布防', wave:1, seed:3507, budget:240,
      tip:'靠门射得早，中路也能照顾两侧。',
      forecast:['疾行 × 4','梦魇 × 3','疾行 × 4'],
      groups:[[0,'sprinter',0,2],[1.2,'grunt',1],[2,'sprinter',2,0],[4,'grunt',1,1],
        [5,'sprinter',0,2],[6.5,'sprinter',0,2]] },
    { title:'铜甲过桥', subtitle:'对付重甲', wave:2, seed:1603, budget:390,
      tip:'重甲怕激光，穿透能打中一排。',
      forecast:['疾行 × 4','重甲 × 3','疾行 × 4'],
      groups:[[0,'brute',1],[.6,'sprinter',0,2],[2,'brute',1],[3,'sprinter',2,0],
        [4,'brute',1],[6,'sprinter',2,0],[7,'sprinter',0,2]] },
    { title:'两翼潮声', subtitle:'围住盾卫', wave:3, seed:2719, budget:460,
      tip:'盾卫怕电磁，等敌群靠拢再出招。',
      forecast:['盾卫 × 2','虫群 × 9','盾卫 × 2'],
      groups:[[0,'bulwark',0,2],[1,'swarm',1,1,1],[3,'bulwark',0,2],
        [4.5,'swarm',1,1,1],[7,'swarm',1,1,1]] },
  ];
  const limit = 30, fps = 60;
  const cost = key => BUILD_DEFS[key].cost.gold;
  const total = plan => plan.reduce((sum, key) => key ? sum + cost(key) : sum, 0);
  const count = round => round.groups.reduce((n, group) => n + group.length - 2, 0);
  function valid(id, plan) {
    return Number.isInteger(id) && !!rounds[id] && Array.isArray(plan) && plan.length === 6 &&
      Array.from(plan).every(k => k === null || towers.includes(k)) && total(plan) <= rounds[id].budget;
  }
  function start(id, plan) {
    if (!valid(id, plan) || !plan.some(Boolean)) return null;
    return world(rounds[id], plan.slice(), Math);
  }
  // Reconstruct up to the first decision point, never beyond the first
  // action. No state snapshots, no second charge, no stored save/reward.
  function rewindTick(summary) {
    const cut=Math.min(summary.castAt??Infinity,summary.firstHit??Infinity,summary.ticks);
    if(cut===summary.ticks)return Math.floor(cut/2);
    return Math.max(0,cut-fps);
  }
  function rewind(id, summary) {
    if(!summary || summary.id!==id || !Number.isInteger(summary.ticks) ||
       summary.ticks<=0 || summary.ticks>limit*fps)return null;
    const ticks=rewindTick(summary);
    if(!Number.isInteger(ticks)||ticks<0||ticks>=summary.ticks)return null;
    const battle=start(id,summary.plan);
    if(!battle)return null;
    for(let n=0;n<ticks;n++)if(!battle.next())return null;
    return battle;
  }
  function world(round, plan, builtins) {
    // Shadow run hooks, time, RNG and presentation. Normal G is never swapped,
    // even for a single tick. Do not allocate callbacks/audio or run scripts.
    let seed = round.seed, ticks = 0, sent = 0, group = 0, spent = '', done = '';
    let firstHit=null, castAt=null;
    const Math = Object.create(builtins);
    Math.random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
    const performance = { now: () => ticks * 1000/fps };
    const quiet = () => {};
    const EventBus = {clear:quiet}, tryDropRune = quiet, checkAchievements = quiet;
    const DreamEngine=undefined, NightWatch=undefined, HiddenSecrets=undefined, WatchUI=undefined,
      DreamEcology=undefined, DreamSound=undefined, MercyPath=undefined, NPCGuardians=undefined,
      NeutralCreatures=undefined, DeepDream=undefined, resetStoryPresentation=undefined,
      showStoryDialog=undefined, BOSS_DIALOG=undefined;
    const SFX = {build:quiet,err:quiet,hit:quiet,boom:quiet,coin:quiet,up:quiet,zap:quiet,weapon:quiet,skill:quiet};
    const Graphics = {profile:{particles:0,density:0,texts:0,impacts:10,beams:20}};
    const Accessibility = { shakeMul: () => 0, flashMul: () => 0 };
    const BossEncounters = {init:quiet,cancel:quiet}; // no bosses or summons in these schedules
    const DOOR_MID_Y = () => LANES[1].doorY;
    const unsupported = () => {throw Error('Feature outside the practice rules');};
    const setTimeout=unsupported, resolveFinalWave=unsupported, gameOver=unsupported, applySave=unsupported;
    /* inject:drill-combat */

    newGame();
    G.experience='combat'; G.state='wave'; G.wave=round.wave; G.waveTime=0; G.gold=round.budget;
    G.track={doorDmg:0,killFire:0,skillUsed:0,maxCombo:0,buildLost:0};
    plan.forEach((key,i)=>{
      if (key && !tryBuild(key, i%2, 2*Math.floor(i/2))) throw Error('Invalid practice layout');
    });
    computeResonance();
    // Sparse door-change log: the comparison line is exact to one tick.
    // No video, frame buffers or full-state snapshots are retained.
    const history = [{tick:0,damage:[0,0,0]}];
    const life = d => d.hp>0 ? Math.max(1,Math.round(d.hp)) : 0;
    const losses = () => G.doors.map(d => d.maxHp - life(d));
    function next() {
      if (done) return false;
      while (group<round.groups.length && Math.round(round.groups[group][0]*fps)<=ticks) {
        const [,type,...where]=round.groups[group++];
        for (const lane of where) {
          // The next group keeps its original position and speed even when a
          // player shoots earlier or switches between the two active skills.
          const combatSeed=seed;
          seed=(round.seed+Math.imul(++sent,0x9e3779b9))>>>0;
          spawnEnemy(type,round.wave,lane);
          seed=combatSeed;
        }
      }
      ticks++; statFrame++;
      const dt=1/fps;
      G.waveTime=ticks*dt;
      CombatTelemetry.tick(dt);
      updateTowers(dt); updateBullets(dt); updateEnemies(dt); updateSkills(dt); updateEffects(dt);
      for(const b of G.buildings){
        if(b.fireFx>0)b.fireFx=Math.max(0,b.fireFx-dt);
        if(b.recoil>0)b.recoil=Math.max(0,b.recoil-9*dt);
      }
      if(firstHit===null && G.doors.some(d=>d.hp<d.maxHp))firstHit=ticks;
      if (G.doors.some(d=>d.broken || d.hp<=0)) done='breach';
      else if (group===round.groups.length && G.enemies.every(e=>e.dead)) done='clear';
      else if (ticks>=limit*fps) done='time';
      const prior=history[history.length-1].damage;
      if(G.doors.some((d,i)=>d.maxHp-life(d)!==prior[i]))history.push({tick:ticks,damage:losses()});
      return !done;
    }
    function cast(key) {
      if (done || spent || !skills.includes(key)) return false;
      useSkill(key); if(!G.buff[key])return false;
      spent=key; castAt=ticks; return true;
    }
    function status() {
      const damage = losses();
      return {ticks, time:ticks/fps, sent, kills:G.stats.kills, status:done, spent, damage,
        loss:damage.reduce((a,b)=>a+b,0), hp:G.doors.map(life),
        left:spent ? Math.max(0,G.buff[spent]) : 0};
    }
    function outputs() {
      return G.buildings.map(b=>({index:b.row+(b.col%2), key:b.type,
        damage:CombatTelemetry.snapshot(b).total}));
    }
    function result() {
      if (!done) return null;
      const s=status();
      const worst=s.damage.indexOf(Math.max(...s.damage));
      const laned = [0,0,0];
      for(const e of G.enemies)if(!e.dead)laned[e.lane]++;
      const busy=laned.indexOf(Math.max(...laned));
      const grade=done!=='clear'?'未守住':s.loss===0?'无损':s.loss<=100?'稳守':'险守';
      return {...s, id:rounds.indexOf(round), firstHit, castAt, grade, plan:plan.slice(), history:history.map(a=>({tick:a.tick,damage:a.damage.slice()})),
        worst:done==='time'?busy:worst,
        outputs:outputs()};
    }
    function draw(drawer) {
      for(const b of G.buildings)drawer.tower(b, bstat(b));
      for(const e of G.enemies)if(!e.dead)drawer.enemy(e);
      for(const shot of G.bullets)drawer.shot(shot);
      for(const fx of G.effects)drawer.effect(fx);
    }
    return {next,cast,status,result,draw,outputs};
  }
  return {lanes,towers,names,rounds,limit,fps,total,count,cost,start,valid,rewind,rewindTick};
})();
