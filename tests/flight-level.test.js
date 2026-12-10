import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile} from '../src/game/progress.js';
import {earnExperience,flightLevelProgress,MAX_FLIGHT_LEVEL} from '../src/game/flight-level.js';
import {MAX_SKILL_CHARGES} from '../src/game/equipment.js';
import {WEAPONS} from '../src/game/rules.js';
import {equipSkill} from '../src/game/skills.js';

const start=()=>new Mission(blankProfile());
const tick=1/60;
const kill=g=>{
  const enemy=g.spawn('skimmer',0,0);
  g.damageEnemy(enemy,enemy.hp);
  return enemy;
};

test('unique enemy kills award experience and automatically increase the damage of real shots',()=>{
  const g=start();
  for(let i=0;i<7;i++) kill(g);
  assert.equal(g.flight.level,1);
  assert.equal(g.flight.experience,168);
  assert.equal(flightLevelProgress(g.flight),168/170);

  const enemy=kill(g);
  assert.equal(g.flight.level,2);
  assert.equal(g.flight.experience,192);
  assert.ok(g.effects.some(effect=>effect.kind==='levelUp'));
  assert.ok(g.audio.includes('levelUp'));
  g.damageEnemy(enemy,99);
  assert.equal(g.flight.experience,192);
  g.move({},tick);
  assert.equal(g.bullets.active.find(b=>b.style==='focus').damage,WEAPONS.focus.damage*1.07);
});

test('later automatic upgrades refill defenses, extend a pulse burst and cap skill charges',()=>{
  const g=start(),p=g.player;
  equipSkill(g.skill,'emp');
  p.shield=0;
  p.hull=4;
  earnExperience(g,410);
  assert.equal(g.flight.level,3);
  assert.equal(p.shield,1);
  earnExperience(g,360);
  assert.equal(g.flight.level,4);
  assert.equal(g.skill.rank,1);
  assert.equal(g.skill.left,2);
  assert.equal(p.weapons.pulse.burstCount,4);
  for(let i=0;i<67;i++) g.move({},tick);
  assert.equal(g.bullets.active.filter(b=>b.style==='pulse').length,8);

  g.skill.left=MAX_SKILL_CHARGES;
  const oldHull=p.maxHull;
  earnExperience(g,2600);
  assert.equal(g.flight.level,MAX_FLIGHT_LEVEL);
  assert.equal(flightLevelProgress(g.flight),1);
  assert.equal(p.shield,2);
  assert.equal(p.maxHull,oldHull+1);
  assert.equal(p.hull,5);
  assert.equal(g.skill.left,MAX_SKILL_CHARGES);
  const damage=p.damage;
  earnExperience(g,2600);
  assert.equal(g.flight.level,MAX_FLIGHT_LEVEL);
  assert.equal(p.damage,damage);
  assert.equal(g.report().level,MAX_FLIGHT_LEVEL);
});

test('an upgrade earned during a skill cast replenishes the charge already spent',()=>{
  const g=start();
  equipSkill(g.skill,'emp');
  earnExperience(g,750);
  g.skill.left=MAX_SKILL_CHARGES;
  g.spawn('skimmer',0,-6);
  assert.equal(g.useSkill(),true);
  assert.equal(g.flight.level,4);
  assert.equal(g.skill.left,MAX_SKILL_CHARGES);
});
