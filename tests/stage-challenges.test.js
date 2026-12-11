import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildExpedition} from '../src/game/expedition.js';
import {updateFlankPressure} from '../src/game/enemies.js';
import {Mission} from '../src/game/mission.js';
import {blankProfile} from '../src/game/progress.js';

const dt=1/60;
const stages=buildExpedition(0);

function missionFor(stage) {
  const operation=stages[stage-1];
  const mission=new Mission(blankProfile(),{stage,operation});
  mission.wave=mission.route.waves.length;
  mission.route={...mission.route,rescueAt:Infinity,supplyAt:Infinity,cache:undefined};
  for(const weapon of Object.values(mission.player.weapons)) weapon.cooldown=Infinity;
  return mission;
}

function startChallenge(stage) {
  const mission=missionFor(stage);
  mission.time=mission.operation.challenges[0].at-dt/2;
  mission.step(dt);
  return mission;
}

function fly(mission,seconds,input={}) {
  for(let i=0;i<Math.round(60*seconds);i++) mission.step(dt,input);
}

test('the seeded expedition schedules escalating hazards between entry and boss',()=>{
  assert.equal(stages[0].challenges[0].kind,'mines');
  assert.equal(stages[1].challenges[0].kind,'artillery');
  const later=stages.filter(entry=>entry.challenges.length===2);
  assert.ok(later.length>20);
  for(const {challenges,route} of later) {
    assert.notEqual(challenges[0].kind,challenges[1].kind);
    assert.ok(challenges[1].at>challenges[0].at+12);
    assert.ok(challenges[1].at+11<route.bossTime);
  }
  assert.equal(stages[199].challenges[0].tier,2);
});

test('mines can be shot, and drifting through a mine hits while the open gap stays safe',()=>{
  const safe=startChallenge(1),p=safe.player,{parts,side}=safe.challenge;
  assert.equal(parts.length,5);
  p.x=side*4.2;
  fly(safe,3.8);
  fly(safe,1.1,{touch:{x:-side*2.1,y:p.y}});
  assert.equal(safe.hits,0);
  fly(safe,1);
  assert.equal(safe.challenge,null);
  assert.equal(safe.structures.length,0);

  const danger=startChallenge(1),center=danger.challenge.parts.find(mine=>mine.x===0);
  danger.fire(center.x,center.y-1.1,0,24,'player',center.hp);
  danger.updateBullets(.09);
  assert.ok(center.dead);
  const neighboring=danger.challenge.parts.find(mine=>!mine.dead);
  danger.player.x=neighboring.x;
  fly(danger,4);
  assert.equal(danger.hits,1);
  assert.equal(danger.player.shield,0);
});

test('artillery telegraphs a fixed impact point and breaking the beacon cancels the pending shell',()=>{
  const stay=startChallenge(2);
  fly(stay,1.3);
  const mark=stay.challenge.lock;
  assert.ok(mark && stay.time<mark.fireAt);
  fly(stay,1.15);
  assert.deepEqual([stay.hits,stay.player.shield,stay.player.hull],[1,0,5]);
  fly(stay,1.16);
  assert.ok(stay.challenge.lock?.low);
  fly(stay,1.47,{touch:{x:4.2,y:stay.player.y}});
  assert.deepEqual([stay.hits,stay.player.hull],[2,3]);

  const dodge=startChallenge(2);
  fly(dodge,1.3);
  fly(dodge,1.15,{touch:{x:3,y:dodge.player.y}});
  assert.equal(dodge.hits,0);
  fly(dodge,1.14);
  assert.ok(dodge.challenge.lock?.low);
  fly(dodge,1.47,{touch:{x:3,y:-5.8}});
  assert.equal(dodge.hits,0);

  const strike=startChallenge(2);
  fly(strike,1.3);
  const [battery]=strike.challenge.parts;
  strike.fire(battery.x,battery.y-1.15,0,24,'player',battery.hp);
  strike.updateBullets(.09);
  assert.equal(strike.challenge.lock,null);
  assert.ok(strike.pickups.some(item=>item.kind==='shield'));
  fly(strike,1.3);
  assert.equal(strike.hits,0);
  assert.equal(strike.challenge,null);
});

test('sweeping across the bottom triggers a low intercept while climbing prevents it',()=>{
  const low=missionFor(3),high=missionFor(3);
  for(let i=0;i<60*16;i++) {
    for(const mission of [low,high]) {
      mission.time+=dt;
      mission.player.x=Math.sin(mission.time*2.27)*5.3;
      mission.player.y=mission===low?-8.5:-6.3;
      updateFlankPressure(mission,dt);
    }
  }
  assert.deepEqual(low.enemies.map(({type,y})=>[type,y]),[['flanker',-10.65],['flanker',-9.95]]);
  assert.equal(high.enemies.length,0);
  low.player.invuln=4;
  for(let i=0;i<100;i++) low.updateEnemies(dt);
  assert.ok(low.bullets.active.some(shot=>shot.style==='strike' && shot.vy>0));
});
