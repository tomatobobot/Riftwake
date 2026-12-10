import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile} from '../src/game/progress.js';

const dt=1/60;

function finalFight() {
  const mission=new Mission({...blankProfile(),route:'ice'},{stage:3,stageCount:3});
  mission.enterBoss();
  mission.boss.y=7.8;
  mission.player.invuln=1;
  return mission;
}

function disableGuns(mission) {
  for(const gun of mission.boss.parts.slice(0,2)) mission.damagePart(gun,gun.hp);
  return mission.boss.parts[2];
}

function advanceUntil(mission,condition) {
  for(let i=0;i<60*8 && !condition();i++) mission.updateBoss(dt);
  assert.ok(condition());
}

test('the final cannons aim before the first salvo, and destroying the marked gun cancels its shot',()=>{
  const mission=finalFight();
  const boss=mission.boss;
  advanceUntil(mission,()=>Boolean(boss.volley));
  const {part,fireAt}=boss.volley;
  assert.ok(fireAt>boss.age);
  assert.equal(mission.bullets.active.length,0);
  mission.damagePart(part,part.hp);
  mission.updateBoss(dt);
  assert.equal(mission.bullets.active.length,0);
  advanceUntil(mission,()=>mission.bullets.active.length>0);
  assert.equal(mission.bullets.active.length,7);
  assert.ok(boss.parts.some(gun=>!gun.dead && gun.firedAt!==undefined));
});

test('the core locks during attacks, and heavy damage cannot skip the emergency phase',()=>{
  const mission=finalFight(),core=disableGuns(mission);
  assert.equal(core.locked,true);
  mission.damagePart(core,core.maxHp*4);
  assert.equal(core.hp,core.maxHp);
  advanceUntil(mission,()=>!core.locked);
  assert.equal(mission.boss.phase,2);
  mission.damagePart(core,core.maxHp*4);
  assert.equal(core.hp,core.maxHp*.5);
  assert.equal(mission.boss.phase,3);
  assert.equal(core.locked,true);
  assert.equal(mission.status,'playing');
  advanceUntil(mission,()=>!core.locked);
  mission.damagePart(core,core.hp);
  assert.equal(mission.status,'victory');
});

test('the emergency curtains emit staggered ranks with a real gap and a second damage window',()=>{
  const mission=finalFight(),core=disableGuns(mission);
  advanceUntil(mission,()=>!core.locked);
  mission.damagePart(core,core.hp);
  const attack=mission.boss.attack,gaps=attack.gaps;
  assert.equal(attack.kind,'wall');
  assert.equal(gaps.length,3);
  assert.deepEqual(new Set(gaps).size,3);

  for(const [index,gap] of gaps.entries()) {
    const before=mission.bullets.active.length;
    advanceUntil(mission,()=>attack.row===index+1);
    const row=mission.bullets.active.slice(before);
    assert.ok(row.length>8);
    assert.ok(row.every(shot=>Math.abs(shot.x-gap)>=attack.width/2));
    assert.equal(core.locked,true);
  }
  advanceUntil(mission,()=>!core.locked);
  assert.equal(mission.boss.attack,null);
  advanceUntil(mission,()=>core.locked);
  assert.equal(mission.boss.attack.kind,'sweep');
});
