// A reproducible combat-policy comparison, not a play-time or win-rate claim.
// No fixture damage, forced kills, admin funds, synthetic quests or time skips.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {campaign}=require('./campaign-sim');
const results=[],seed=20261110;
let reference;
const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
for(const [mode,answer,letters,ending] of [
  ['story',0,true,'trust_heard'],['story',1,true,'listen_gratitude'],['combat',1,false,null]
]){
  const options={seed,difficulty:'normal',experience:mode,watchChoices:letters,
    responses:Object.fromEntries(Array.from({length:60},(_,i)=>[i+1,answer]))};
  // Compare everything returned by the simulator except presentation.
  const {experience,videos,watchLog=[],dialogs=[],endingIds,...simulation}=JSON.parse(JSON.stringify(campaign(options)));
  assert.equal(simulation.won,true);
  assert.equal(simulation.runs,1);
  assert.equal(simulation.history,1);
  assert.equal(simulation.samples.length,60);
  assert.equal(simulation.admin,false);
  assert.deepEqual(simulation.errors,[]);
  assert.deepEqual(endingIds,ending?[ending]:[]);
  assert.equal(watchLog.length,letters?14:0);
  assert.equal(dialogs.filter(d=>d.key.startsWith('wave:')).length,ending?37:0);
  assert.equal(videos,ending?12:0,'VM media requests, not a codec test');
  if(reference)assert.deepEqual(simulation,reference,mode+' answer '+answer);
  else reference=simulation;
  const record={experience,answer:ending?answer:null,letters:watchLog.length,endingIds,dialogActions:dialogs.length,mediaRequests:videos,
    samples:simulation.samples.length,seconds:simulation.seconds,kills:simulation.kills,leaks:simulation.leaks,damage:simulation.damage,
    gold:simulation.gold,souls:simulation.souls,sha256:hash(simulation),sampleHash:hash(simulation.samples)};
  results.push(record);console.log(JSON.stringify(record));
}
const out=path.join(__dirname,'..','artifacts');fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'story-equivalence.json'),JSON.stringify({seed,vmSimulation:true,physicalPlayerTrial:false,results},null,2));
