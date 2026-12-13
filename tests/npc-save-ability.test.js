const assert=require('node:assert/strict');
const {createGame}=require('./runtime');
const game=createGame(155);
const result=JSON.parse(game.run(`(()=>{
 newGame();
 const healer=NPCGuardians.recruitNPC('healer_npc','lane_0');
 healer.cooldown=.7;
 let d=SaveSystem.capture();
 tryBuild('miner',0,0);
 d.dream.npcs.push({id:'npc_1',roomId:'lane_0'}, {id:'npc_1',roomId:'lane_1'}, {id:'hero',roomId:'lane_2'}, {id:'guardian',roomId:'bad'},null);
 newGame(d);
 const actual=NPCGuardians.getRecruited().map(v=>[v.def.id,v.def.ability,v.roomId,v.active,v.cooldown]);
 const recapture=SaveSystem.capture().dream.npcs;
 G.gold=500;
 const row=0;tryBuild('miner',0,row);
 const b=G.grid[row*COLS];
 const room=NPCGuardians._getBuildingsInRoom(actual[0][2]);
 let heals=false,cooled=false;
 if (room.length) {
   room[0].hp=room[0].maxHp-30;
   const hp=room[0].hp;
   NPCGuardians.processNPCTick(.2);cooled=room[0].hp===hp;
   NPCGuardians.processNPCTick(.6);heals=room[0].hp>hp;
 }
 return JSON.stringify({actual,recapture,heals,cooled});
})()`));
assert.deepEqual(result.actual,[['healer_npc','heal','lane_0',true,.7],['healer_npc','heal','lane_1',true,0]]);
assert.deepEqual(result.recapture,[
 {id:'healer_npc',roomId:'lane_0',active:true,cooldown:.7},
 {id:'healer_npc',roomId:'lane_1',active:true,cooldown:0}
]);
assert.equal(result.heals,true,'a reloaded medic must actually heal after cooldown');
assert.equal(result.cooled,true,'cooldown lasts until readiness');
console.log('NPC saves: canonical and legacy IDs, cooldown, active healing, duplicates and invalid room handled.');
