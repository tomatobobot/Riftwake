import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Campaign} from '../src/game/campaign.js';
import {Mission} from '../src/game/mission.js';
import {blankProfile, loadProfile, recordRun, writeProfile} from '../src/game/progress.js';

const dt=1/60;

function startDock(mission) {
  mission.time=mission.route.rescueAt;
  mission.updateObjectives(0);
}

function followRescue(mission,frames) {
  for(let i=0;i<frames;i++) {
    const {rescue,player}=mission;
    player.x=rescue.x;
    player.y=rescue.y-1;
    mission.time+=dt;
    mission.updateObjectives(dt);
  }
}

test('night harbor opens both timed objectives together and fixed low flying misses them',()=>{
  const mission=new Mission({...blankProfile(),route:'harbor'});
  startDock(mission);
  assert.ok(mission.rescue.x>0 && mission.jammer.x<0);
  assert.ok(mission.jammer.locked);
  for(let i=0;i<60*9;i++) {
    mission.player.x=Math.sin(i*dt*Math.PI/2)*5.55;
    mission.time+=dt;
    mission.updateObjectives(dt);
  }
  assert.equal(mission.rescue.state,'missed');
  assert.ok(mission.jammer.dead);
  assert.equal(mission.marks.jammer,false);
  mission.enterBoss();
  assert.ok(!mission.boss.parts[0].dead);
  for(const gun of mission.boss.parts.slice(0,2)) mission.damagePart(gun,gun.hp);
  assert.ok(mission.enemies.some(enemy=>enemy.type==='warden'));
});

test('closing on the jammer lets normal rounds destroy it and disables the boss port weapon and escorts',()=>{
  const mission=new Mission({...blankProfile(),route:'harbor'});
  startDock(mission);
  const {jammer,player}=mission;
  mission.fire(jammer.x,jammer.y-1.6,0,24,'player',70);
  mission.updateBullets(.1);
  assert.equal(jammer.hp,jammer.maxHp);

  Object.assign(player,{x:jammer.x,y:jammer.y-2.2});
  mission.updateObjectives(0);
  assert.equal(jammer.locked,false);
  for(let i=0;i<2;i++) {
    mission.fire(player.x,player.y,0,24,'player',70);
    mission.updateBullets(.15);
  }
  assert.equal(mission.marks.jammer,true);
  assert.equal(mission.score,1100);
  assert.equal(mission.report().markTotal,4);

  mission.enterBoss();
  const [port,starboard,core]=mission.boss.parts;
  assert.equal(port.dead,true);
  assert.equal(core.locked,true);
  mission.damagePart(starboard,starboard.hp);
  assert.equal(core.locked,false);
  mission.player.invuln=25;
  for(let i=0;i<60*19;i++) mission.updateBoss(dt);
  assert.equal(mission.enemies.length,0);
});

test('harbor rescue requires close escort and carries repair into the next stage',()=>{
  const abandoned=new Mission({...blankProfile(),route:'harbor'});
  startDock(abandoned);
  followRescue(abandoned,30);
  assert.equal(abandoned.rescue.state,'flight');
  abandoned.player.x=-6;
  abandoned.updateObjectives(6.6);
  assert.equal(abandoned.rescue.state,'lost');
  assert.equal(abandoned.marks.rescue,false);

  const campaign=new Campaign(blankProfile(),()=>.2),mission=campaign.session;
  startDock(mission);
  followRescue(mission,198);
  assert.equal(mission.rescue.state,'saved');
  assert.equal(mission.marks.rescue,true);
  mission.player.hull=2;
  mission.enterBoss();
  for(const part of mission.boss.parts) mission.damagePart(part,part.hp);
  assert.equal(campaign.advance().player.hull,5);
});

test('the expedition support encounter awards the completed branch and closes the other',()=>{
  const profile=blankProfile(),campaign=new Campaign(profile,()=>0),operation=campaign.stages[1];
  const rescue=new Mission(profile,{stage:2,operation});
  startDock(rescue);
  rescue.player.hull=2;
  rescue.player.shield=0;
  followRescue(rescue,198);
  assert.equal(rescue.rescue.state,'saved');
  assert.ok(rescue.jammer.dead && !rescue.marks.jammer);
  assert.equal(rescue.report().markTotal,3);
  assert.deepEqual([rescue.player.hull,rescue.player.shield],[4,1]);
  rescue.enterBoss();
  assert.equal(rescue.boss.parts[0].dead,false);

  const sabotage=new Mission(profile,{stage:2,operation});
  startDock(sabotage);
  Object.assign(sabotage.player,{x:sabotage.jammer.x,y:sabotage.jammer.y-2});
  sabotage.updateObjectives(0);
  sabotage.damagePart(sabotage.jammer,sabotage.jammer.hp);
  assert.ok(sabotage.marks.jammer && !sabotage.marks.rescue);
  assert.equal(sabotage.rescue.state,'missed');
  sabotage.enterBoss();
  assert.equal(sabotage.boss.parts[0].dead,true);
});

test('four-objective harbor records retain old three-objective scores',()=>{
  let data=JSON.stringify({history:[{route:'harbor',score:99,time:20,markCount:3}]});
  const storage={getItem:()=>data,setItem:(_key,value)=>{data=value;}};
  const profile=loadProfile(storage);
  recordRun(profile,{route:'harbor',score:1100,time:80,markCount:4,markTotal:4});
  writeProfile(profile,storage);
  assert.deepEqual(loadProfile(storage).history.map(run=>[run.markCount,run.markTotal]),[[4,4],[3,3]]);
});
