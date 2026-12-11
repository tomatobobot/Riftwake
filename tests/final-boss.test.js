import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {buildExpedition} from '../src/game/expedition.js';
import {blankProfile} from '../src/game/progress.js';
import {SWEEP_MOUNT} from '../src/game/sweep-beam.js';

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
  assert.ok(mission.bullets.active.every(shot=>shot.damage===2));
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

test('the final sweep follows the emitter, only damaging players on the live ray',()=>{
  for(const side of [-1,1]) {
    const mission=finalFight();
    const {boss,player}=mission;
    player.x=side*5;
    player.invuln=0;
    disableGuns(mission);
    const {beam}=boss;
    assert.equal(Math.sign(beam.end-beam.start),-side);

    function advanceTo(age,along,across=0) {
      const sin=Math.sin(beam.heading),cos=Math.cos(beam.heading);
      player.x=beam.x+along*sin+across*cos;
      player.y=beam.from-along*cos+across*sin;
      mission.updateBoss(age-beam.age);
    }

    advanceTo(beam.warning-.02,10);
    assert.equal(mission.hits,0);
    assert.equal(beam.heading,beam.start);
    assert.equal(beam.x,boss.x);
    assert.equal(beam.from,boss.y-SWEEP_MOUNT);
    advanceTo(beam.warning+.003,10);
    assert.equal(mission.hits,0);
    advanceTo(beam.warning+.01,10,2);
    assert.equal(mission.hits,0);
    advanceTo(beam.age+dt,-2);
    assert.equal(mission.hits,0);
    advanceTo(beam.age+dt,7);
    assert.equal(mission.hits,1);
    assert.deepEqual([player.shield,player.hull],[0,5]);
    assert.equal(mission.audio.filter(sound=>sound==='bossSweep').length,1);

    player.invuln=0;
    advanceTo(beam.warning+beam.active-.01,10,10);
    assert.ok(Math.abs(beam.heading-beam.end)<.001);
    advanceTo(beam.warning+beam.active+.01,10);
    assert.equal(mission.hits,1);
    assert.equal(boss.beam,beam);
    assert.equal(boss.parts[2].locked,true);
    mission.updateBoss(beam.release);
    assert.equal(boss.beam,null);
    assert.equal(boss.parts[2].locked,false);
  }
});

test('flagship sweep deals three damage once even when the player stays in the live beam',()=>{
  const operation=buildExpedition(0).at(-1);
  const mission=new Mission(blankProfile(),{stage:operation.stage,operation});
  mission.enterBoss();
  const {boss,player}=mission;
  boss.y=7.8;
  player.shield=2;
  const core=disableGuns(mission);
  boss.beam.start=boss.beam.end=0;
  while(boss.beam) {
    player.x=boss.x;
    player.invuln=0;
    mission.updateBoss(dt);
  }
  assert.deepEqual([player.shield,player.hull,mission.hits],[0,5,1]);
  assert.equal(core.locked,false);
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
    assert.ok(row.every(shot=>shot.damage===2));
    assert.equal(core.locked,true);
  }
  advanceUntil(mission,()=>!core.locked);
  assert.equal(mission.boss.attack,null);
  advanceUntil(mission,()=>core.locked);
  assert.equal(mission.boss.attack.kind,'sweep');
});
